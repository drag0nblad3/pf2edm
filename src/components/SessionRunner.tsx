import { fortunateDice, plainSkillDice } from '../lib/campaigns/sessionFortune';
import { FEYS_FORTUNE } from '../lib/rules/integration/skillFeatIds';
import {chapterEntryCompiledEffects} from '../lib/campaigns/chapterCompiledEffects';
import {projectPortableExplorationEffects} from '../lib/rules/integration/portableCompiledEffects';
import {planAuthoredInvestigation,investigationReplacementChoices,solidLeadDesignationAvailable} from '../lib/rules/exploration/investigationCases';
import {explorationInspectionAvailable,spendExplorationInspection} from '../lib/rules/integration/investigatorInspection';
import {createSessionSpiritActions} from './sessionSpiritActions';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';
import {useSessionAfflictionBoundary} from './useSessionAfflictionBoundary';
import {choiceRecorded,dialogueAttemptKey,dialogueOptionAsked,availableDialogueSpeakers} from '../lib/storyChoices';
import {companionVitality,type CompanionHpByOwner} from '../lib/campaigns/companionVitality';
import {useRestAutosave} from './useRestAutosave';
import {useSessionHazardInteraction,SessionHazardGate} from './useSessionHazardInteraction';
import {sessionResumeIssue} from '../lib/campaigns/sessionResume';
import {resolveSceneRoute,sceneExitIssue,combatCompletionFlag,combatVictoryRecorded} from '../lib/campaigns/sceneRoutes';
import {hubLeadAvailable,hubSegmentsSpent} from '../lib/campaigns/hubProgress';
import {buyExpeditionSupply,refundExpeditionSupply} from '../lib/campaigns/sessionCommerce';
import {useSessionCommerce} from './useSessionCommerce';
import {canParticipate,projectSessionParty,sessionChallengeActor} from '../lib/campaigns/challengeChecks';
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
import type {RestSurroundings} from '../lib/campaigns/restHealing';
import { createSessionRecoveryActions } from '../lib/campaigns/sessionRecovery';
import { buildCompletedSessionRecord, buildSessionReflectionNotes } from '../lib/campaigns/sessionDebrief';
import { settleContest } from '../lib/campaigns/conversationContest';
import { dueGifts } from '../lib/campaigns/sessionGifts';
import { buildInitialConvLog, clearSessionProgress, loadSessionProgress, type ConvLogEntry, type SavedSessionProgress, type XpLedgerEntry } from '../lib/campaigns/sessionProgress';
import { ResolvedAvatar } from './ResolvedArtImg';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CampaignState,
  CharacterSheet,
  CompletedSessionRecord,
  ConsumableItem,
  CharacterNote,
  ConversationScene,
  DebriefScene,
  DialogueOption,
  ExplorationActivity,
  ExplorationScene,
  HubLead,
  HubScene,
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
  RestClock,
} from '../lib/restTracking';
import { authoredUtilitySpellOptions } from '../lib/rules/exploration/utilitySpellAccess';
import { planCastResources } from '../lib/rules/integration/spellCastResources';
import { resolveSqueeze, squeezeEligibility } from '../lib/rules/exploration/squeeze';
import {createHazardSearchActions,useSessionHazardProgress} from '../lib/campaigns/hazardSearch';
import {describeSprungTrap,sceneTrapXp,springSceneTrap,springFailureTrap,trapAttemptOutcome} from '../lib/campaigns/sceneTraps';
import {dieRollerFromRandom} from '../lib/rules/resolution/checks';
import {lockShots} from '../lib/campaigns/lockShots';
import {checkPlace,spendComeback,type CheckPlace} from '../lib/rules/exploration/courteousComeback';
import {sceneSettlement} from '../data/campaigns/sceneSettlements';
import {sessionInventory} from '../lib/campaigns/sessionInventory';
import {deliverLoot,expeditionLedger,restartedExpedition,withDelivered} from '../lib/campaigns/itemDelivery';
import {tradableItems,tradeInSession,type SessionPacks,type SessionTrade} from '../lib/campaigns/sessionTrade';
import {exactConsumableUse} from '../lib/campaigns/sessionConsumables';
import { hotspotYieldsLoot, revealedScene, resolveExplorationCheck, resolveExplorationAssurance, resolveExplorationAttempt, resolveKnowledgeFollowUp, resolveDialogueCheck, resolveDialogueNarration } from '../lib/campaignExploration';
import {sessionEntryResources,reconcileSessionCasters} from '../lib/campaigns/sessionEntryResources';
import { DailyPreparationsPanel } from './DailyPreparationsPanel';
import {
  degreeLabel,
  rollD20,
  formatSecretRollText,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { merchantStock, type MerchantOffer } from '../lib/merchantStock';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { useInspect } from './InspectOverlay';
import { useDmMode } from '../lib/dmMode';
import {
  buildChoiceNote,
  buildChoiceRecord,
  choiceFlag,
  isChoiceDecided,
  meetsFlagGate,
  selectReflectionQuestion,
} from '../lib/storyChoices';
import { DowntimeProgress } from './DowntimeSceneView';
import {canChangeGear,planGearChange,type GearChange,type GearPlan} from '../lib/campaigns/sessionGear';
import {exploringParty,keepUp} from '../lib/rules/exploration/standingEffects';
import {TIME_THAT_MATTERS,costWorthShowing,firstExpiryMinutes,roughDuration} from '../lib/campaigns/shownTime';


const STARTING_STIPEND_GP = 24;


import {restoreRestrictedSessionCasters,restrictedSpellSessionAuthority} from '../lib/rules/integration/restrictedSpellSession';
import {type EnemyDifficulty} from '../lib/rules/combat/enemyCognition';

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
  /** Hands items to heroes and between them, against the campaign as it is then. */
  onUpdateCampaign?: (change: (campaign: CampaignState) => CampaignState) => void;
}


import {EXPLORATION_ACTIVITIES,EXPLORATION_ACTIVITY_HINTS} from './sessionExplorationActivities';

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
    try{const entry=chapterEntryRecovery(campaign,session,party);chapterEntryCompiledEffects(campaign,session.id,party,entry.clock);}catch{return {ok:false as const,reason:'Invalid committed recovery or effect clock'};}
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
  onUpdateCampaign,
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
  const {gold:goldPurseGp,purchases:purchasedConsumablesByPc,loot:foundLoot}=commerce.state;
  const lootFound=useMemo(()=>withDelivered(foundLoot,campaign),[foundLoot,campaign.expedition,campaign.activeSessionId]);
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
  const [entryCompiledEffects]=useState(()=>chapterEntryCompiledEffects(campaign,session.id,party,entryRecovery.clock));
  const [partyCompiledEffects,setPartyCompiledEffects]=useState<NonNullable<SavedSessionProgress['partyCompiledEffects']>>(()=>savedProgress?savedProgress.partyCompiledEffects??{}:entryCompiledEffects);
  const [partyConditions, setPartyConditions] = useState<Record<string, ConditionInstance[]>>(() => {
    const defaults = chapterEntryConditions(party,entryRecovery.clock);
    return savedProgress?.partyConditions ? { ...defaults, ...savedProgress.partyConditions } : defaults;
  });
  const [battleMedicineImmunity, setBattleMedicineImmunity] = useState<Record<string, string[]>>(
    () => savedProgress?.battleMedicineImmunity ?? entryRecovery.battleMedicineImmunity
  );
  const [fightersByNode, setFightersByNode] = useState<Record<string, string[]>>(() => savedProgress?.fightersByNode ?? {});
  const [creatureTemplatesByNode, setCreatureTemplatesByNode] = useState<Record<string, Record<string, 'none' | 'weak' | 'elite'>>>(
    () => savedProgress?.creatureTemplatesByNode ?? {}
  );
  const [enemyDifficulty, setEnemyDifficulty] = useState<EnemyDifficulty | undefined>(() => savedProgress?.enemyDifficulty);
  const [partyShieldHp, setPartyShieldHp] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.filter((p) => p.shield).map((p) => [p.id, p.shield!.currentHp]));
    return savedProgress?.partyShieldHp ? { ...defaults, ...savedProgress.partyShieldHp } : defaults;
  });

  const [partyShieldPatches,setPartyShieldPatches]=useState<Record<string,boolean>>(()=>savedProgress?.partyShieldPatches??Object.fromEntries(party.filter(p=>p.shield).map(p=>[p.id,!!p.shield!.temporaryPatch])));
  const [restClock, setRestClock] = useState<RestClock>(() => savedProgress?.restClock ?? entryRecovery.clock);
  const [shortRestsAtNode, setShortRestsAtNode] = useState<Record<string, number>>(
    () => savedProgress?.shortRestsAtNode ?? {}
  );
  const [dailyPrep, setDailyPrep] = useState<{ summary: string[] } | null>(savedProgress?.dailyPrep??null);
  const [confirmDailyRest, setConfirmDailyRest] = useState(false);
  const [restPlace,setRestPlace]=useState<{node:string;where:RestSurroundings[]}>({node:'',where:[]});
  const [showRecoveryBar, setShowRecoveryBar] = useState(savedProgress?.showRecoveryBar??false);
  const [recoveryLog, setRecoveryLog] = useState<string[]>([]);
  const [confirmRestart, setConfirmRestart] = useState(false);

  const [selectedPcId, setSelectedPcId] = useState<string>('auto');
  const {hotspotResults,squeezeProgress,resultsNow,squeezeNow,claimHotspot,publishSqueeze,resetExplorationAttempts}=useExplorationAttempts(savedProgress);
  const {simpleHazardStates,setSimpleHazardStates,simpleHazardReceipts,setSimpleHazardReceipts,hazardSearchRef,resetHazards,pitEncounter,frozenEncounter,nooseEncounter,complexHazardEncounter,adoptEncounters}=useSessionHazardProgress(savedProgress);
  const [hotspotGmDetails, setHotspotGmDetails] = useState<Record<string, string>>(()=>savedProgress?.hotspotGmDetails??{});
  const [discoveredMarkerIds, setDiscoveredMarkerIds] = useState<string[]>(
    () => savedProgress?.discoveredMarkerIds ?? []
  );
  /** What came of a failed attempt that left a trap armed. */
  const [trapRetryNotes,setTrapRetryNotes]=useState<Record<string,string>>({});
  const [xpLedger, setXpLedger] = useState<XpLedgerEntry[]>(
    () => savedProgress?.xpLedger ?? []
  );
  const [showOutfitter, setShowOutfitter] = useState(false);
  const openOutfitter = () => {
    setShowOutfitter(true);
    setShowRecoveryBar(false);
  };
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

  const handleBuySupply=(offer:MerchantOffer,targetPcId:string):boolean=>{
    if(!canAccessOutfitter)return false;
    const stock=merchantStock(campaign.id,session.sessionNumber,Math.max(1,...party.map(p=>p.level)));
    const id='expedition-purchase-'+Date.now()+'-'+Math.random().toString(36).slice(2,9);
    const next=buyExpeditionSupply(commerce.current.current,stock,offer.id,party,targetPcId,id,!!campaign.variantRules?.ammunitionTracking);
    if(!next)return false;
    commerce.publish(next);
    advanceExplorationTime(EXPLORATION_TIME.purchase,'Purchase equipment or supplies');
    playSfx('click');
    return true;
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
        partyConditions,partyCompiledEffects,
        battleMedicineImmunity,
        partyShieldHp,partyShieldPatches,
        creatureTemplatesByNode,
        fightersByNode,
        enemyDifficulty,
        restClock,
        shortRestsAtNode,
        hotspotResults,hotspotGmDetails,
        squeezeProgress,
        simpleHazardStates,simpleHazardReceipts,pitEncounter,frozenEncounter,nooseEncounter,complexHazardEncounter,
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
  const explorationEffects=projectPortableExplorationEffects(partyCompiledEffects,party,campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock}));
  const sessionEffectClock={sessionStartSeconds:campaignElapsedSeconds(campaign,{sessionId:session.id,clock:{totalMinutes:0}})};
  const effectParty=exploringParty(party).map(pc=>({...pc,sessionEffectClock,explorationCompiledEffects:explorationEffects[pc.id]}));
  const hazard=useSessionHazardInteraction(campaign.id,session,effectParty,session.nodes[currentNodeId],autosavePayload,progress=>{
    setPartyHp(progress.partyHp);setPartyConditions(progress.partyConditions??{});setPartyCompiledEffects(progress.partyCompiledEffects??{});
    adoptEncounters(progress);setSimpleHazardStates(progress.simpleHazardStates??{});setSimpleHazardReceipts(progress.simpleHazardReceipts??{});
    flagsNow.current=progress.sessionFlags;setSessionFlags(progress.sessionFlags);
    setPartyShieldHp(progress.partyShieldHp??{});setPartyShieldPatches(progress.partyShieldPatches??{});if(progress.partyHeroPoints)setPartyHeroPoints(progress.partyHeroPoints);if(progress.partyCasters)setPartyCasters(progress.partyCasters);setXpLedger(progress.xpLedger??[]);if(progress.restClock)setRestClock(progress.restClock);
  });
  const afflictionBoundary=useSessionAfflictionBoundary(campaign,session.id,party,restClock,partyHp,partyConditions,setPartyHp,setPartyConditions,!!settling||hazard.hazardBusy||!restrictedAuthority.ok);
  const {reset:resetRestAutosave,warning:restAutosaveWarning}=useRestAutosave(campaign,session,party,savedProgress,autosavePayload,!!settling||hazard.hazardBusy||!restrictedAuthority.ok||afflictionBoundary.pending||!!afflictionBoundary.error);

  // Finds and purchases go to the hero they are for as soon as there is one, whatever they came from.
  useEffect(()=>{
    if(!settling&&onUpdateCampaign&&deliverLoot(campaign,lootFound)!==campaign)onUpdateCampaign(prev=>deliverLoot(prev,lootFound));
  },[lootFound,settling]);

  const handleRestartSession = () => {
    const setOut=restartedExpedition(campaign),party=setOut.roster.filter(pc=>setOut.activePartyIds.includes(pc.id));
    if(setOut!==campaign)onUpdateCampaign?.(restartedExpedition);
    clearSessionProgress(campaign.id, session.id);
    resetRestAutosave();
    resetTrialClock();
    const startNode = session.nodes[session.startNodeId];
    nodeNow.current=session.startNodeId;
    setCurrentNodeId(session.startNodeId);
    setVisitedNodes([session.startNodeId]);
    setFightersByNode({});
    setVisitedLeadIds([]);
    setActiveLeadTime(null);
    flagsNow.current=[...campaign.worldFlags];setSessionFlags(flagsNow.current);
    setNoticedSeeds([]);
    setAdjudicationNotes([]);
    setConsumablesUsedByPc({});
    setLootFound([]);giftsHanded.current.clear();setGiftNotices([]);
    const baseline=sessionEntryResources(party);
    setPartyHp(baseline.hp);
    setPartyCompanionHp(companionVitality(party));
    setPartyFocus(baseline.focus);
    setPartyCasters(baseline.casters);
    setPartyHeroPoints(Object.fromEntries(party.map((p) => [p.id, 1])));
    setPartyConditions(chapterEntryConditions(party,entryRecovery.clock));setPartyCompiledEffects(structuredClone(entryCompiledEffects));
    setBattleMedicineImmunity(entryRecovery.battleMedicineImmunity);
    setPartyDaily(baseline.daily);
    setHotspotGmDetails({});
    setRecoveryLog([]);
    setPartyShieldHp(Object.fromEntries(party.filter((p) => p.shield).map((p) => [p.id, p.shield!.currentHp])));
    setRestClock(entryRecovery.clock);
    setShortRestsAtNode({});
    setDailyPrep(null);
    resetExplorationAttempts();setTrapRetryNotes({});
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

  const currentNode = useMemo(()=>revealedScene(session.nodes[currentNodeId],sessionFlags),[session,currentNodeId,sessionFlags]);
  const liveParty=projectSessionParty(effectParty,partyHp,partyConditions).map(pc=>({...pc,daily:partyDaily[pc.id]??pc.daily}));
  const isAutoBest = selectedPcId === 'auto';
  const activePc = party.find((p) => p.id === selectedPcId) ?? party[0];

  const resolveSkillActor=(skill?:SkillKey,bgKeyword?:string)=>sessionChallengeActor(liveParty,activePc?.id,isAutoBest,skill,bgKeyword);

  const dialogueSpeakers=(opt:DialogueOption)=>availableDialogueSpeakers(opt,liveParty.filter(canParticipate),askedOptionIds,[...(campaign.choiceLog??[]),...storyChoices]);
  const dialogueCheck=(opt:DialogueOption)=>resolveDialogueCheck(opt,dialogueSpeakers(opt),selectedPcId);
  const dialogueActor=(opt:DialogueOption)=>{
    if(opt.skill||opt.isSecret||opt.dc!==undefined)return dialogueCheck(opt)?.actor;
    const eligible=dialogueSpeakers(opt);
    const preferred=resolveSkillActor(undefined,opt.requiresTraitOrBgKeyword);
    return eligible.find(p=>p.id===preferred?.id)??(isAutoBest?eligible[0]:undefined);
  };

  // A new scene opens at its first line, not wherever the last one was scrolled to.
  const preparing=!!dailyPrep;
  useEffect(()=>{window.scrollTo(0,0);},[currentNodeId,preparing]);

  // Gifts follow from flags and places, so they arrive however the party earned them.
  const giftsHanded=useRef(new Set<string>());
  const [giftNotices,setGiftNotices]=useState<{id:string;thanks:string;items:string}[]>([]);
  useEffect(()=>{
    if(settling)return;
    const due=dueGifts(session.gifts,{sessionId:session.id,nodeId:currentNodeId,sessionFlags,earlierFlags:campaign.worldFlags,lootFound,partyIds:party.map(p=>p.id)}).filter(({gift})=>!giftsHanded.current.has(gift.id));
    if(!due.length)return;
    for(const {gift} of due)giftsHanded.current.add(gift.id);
    const coinGp=due.reduce((sum,d)=>sum+d.coinGp,0);
    if(coinGp>0)setGoldPurseGp(gp=>gp+coinGp);
    setLootFound(prev=>[...prev,...due.flatMap(d=>d.loot)]);
    setGiftNotices(prev=>[...prev,...due.map(({gift})=>({id:gift.id,thanks:gift.thanks,items:gift.items.map(i=>i.name+(i.perHero?` (${i.perHero} for each hero)`:'')).join(', ')}))]);
  },[session,currentNodeId,sessionFlags,settling]);

  const renderAvatar = (
    src: string | null | undefined,
    name: string,
    color: string,
    className: string
  ) => <ResolvedAvatar src={src} name={name} color={color} className={className} />;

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

    const travel=sceneTravel(currentNode,target,visitedNodes.includes(targetId),false,liveParty);
    if(travel.minutes>0)advanceClockWithFatigue(travel.minutes,travel.minutes>=TIME_THAT_MATTERS?`Travel to ${target.title} (${roughDuration(travel.minutes)}${travel.hustleMinutes?', Hustling for '+roughDuration(travel.hustleMinutes):''}).`:undefined);
    if(activeLeadTime&&(target.id===activeLeadTime.hubId||target.type==='hub'||target.type==='debrief')){
      const remaining=remainingLeadMinutes(activeLeadTime,clockNow());
      if(remaining>0)advanceExplorationTime(remaining,'Finish the lead');
      setActiveLeadTime(null);
    }
    setCurrentNodeId(targetId);
    setVisitedNodes((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
    setShowRecoveryBar(false);
    setConfirmDailyRest(false);
    setShowOutfitter(false);
    setGearPcId(null);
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

  /** Current and prior choices used for gating. */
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

  // The players say where they rest; the answer holds for this scene only.
  const restSurroundings=restPlace.node===currentNode.id?restPlace.where:[];
  const toggleRestSurroundings=(where:RestSurroundings)=>setRestPlace({node:currentNode.id,where:restSurroundings.includes(where)?restSurroundings.filter(w=>w!==where):[...restSurroundings,where]});
  const {shortRestsHere,clockNow,...recovery}=createSessionRecoveryActions({ restSurroundings, party:effectParty, currentNode, restClock, shortRestsAtNode, partyHp, partyFocus, partyDaily, partyConditions, partyShieldHp, partyShieldPatches,setPartyShieldPatches, partyCasters, partyCompanionHp, campaignNowSeconds:campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock}), setRestClock, setPartyHp, setPartyCompanionHp, setPartyFocus, setPartyDaily, setPartyConditions, setPartyCompiledEffects, setPartyShieldHp, setPartyCasters, setShortRestsAtNode, setBattleMedicineImmunity, setRecoveryLog, setConfirmDailyRest, setDailyPrep, onUpdateCharacter:onUpdateCharacter?(pc=>{const {explorationCompiledEffects:_projection,sessionEffectClock:_clock,...sheet}=pc;onUpdateCharacter(sheet);}):undefined });
  const {currentRestRules,advanceClockWithFatigue}=recovery;

  const inspectionNow=()=>campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock});
  const freeExplorationInspection=(actor:CharacterSheet|undefined,action:ExplorationScene['hotspots'][number]['checkAction'],minutes:number)=>explorationInspectionAvailable(actor,action,minutes,inspectionNow());
  const comebackPlace=()=>checkPlace(sceneSettlement(currentNode?.id),inspectionNow());
  const [readiedFortune,setReadiedFortune]=useState<string>();
  const skillDice=fortunateDice(readiedFortune,actorId=>{
    setReadiedFortune(undefined);
    setPartyDaily(prev=>{const daily=prev[actorId]??liveParty.find(p=>p.id===actorId)?.daily;return {...prev,[actorId]:{...daily,classFeatureDailyUses:[...daily?.classFeatureDailyUses??[],FEYS_FORTUNE]}};});
  });
  const recordComeback=(actorId:string,place:CheckPlace)=>setPartyDaily(prev=>({...prev,[actorId]:spendComeback(prev[actorId]??liveParty.find(p=>p.id===actorId)?.daily,place)}));
  const settleExplorationInspection=(actor:CharacterSheet,action:ExplorationScene['hotspots'][number]['checkAction'],minutes:number)=>{
    const now=inspectionNow();
    if(now===undefined||!explorationInspectionAvailable(actor,action,minutes,now))return false;
    const daily=spendExplorationInspection(actor,action,minutes,now);
    setPartyDaily(prev=>({...prev,[actor.id]:{...(prev[actor.id]??actor.daily),actionReadyAt:{...(prev[actor.id]??actor.daily)?.actionReadyAt,...daily.actionReadyAt}}}));
    return true;
  };
  const settleAuthoredLead=(actor:CharacterSheet,context:Pick<ExplorationScene['hotspots'][number],'investigationTopicId'|'opensInvestigation'|'checkAction'>,minutes:number,interrogation=false)=>{
    const now=inspectionNow();
    if(now===undefined)return 0;
    // Both lead slots full: the player decides whether to pursue the new
    // lead, which current lead ends, and whether it becomes the Solid Lead.
    const full=investigationReplacementChoices(actor);
    let choice:{replace?:string;solid?:boolean}|undefined;
    if(full.length===2&&planAuthoredInvestigation(actor,context,now,minutes,interrogation,{replace:full[0]})){
      if(!window.confirm(actor.name+': Pursue a Lead on "'+context.investigationTopicId+'"? This ends one of your two current leads.'))return 0;
      const replace=window.confirm('Stop pursuing "'+full[0]+'"?\nOK ends "'+full[0]+'". Cancel ends "'+full[1]+'".')?full[0]:full[1];
      choice={replace,solid:solidLeadDesignationAvailable(actor)&&window.confirm('Make "'+replace+'" your solid lead for the day? You can switch back to it with a single action.')};
    }
    const plan=planAuthoredInvestigation(actor,context,now,minutes,interrogation,choice);
    if(!plan)return 0;
    setPartyDaily(prev=>({...prev,[actor.id]:{...(prev[actor.id]??actor.daily),investigationCases:plan.daily.investigationCases,actionReadyAt:{...(prev[actor.id]??actor.daily)?.actionReadyAt,[plan.cooldownKey]:plan.readyAt}}}));
    setRecoveryLog(prev=>[actor.name+' · Pursue a Lead: '+context.investigationTopicId+(plan.replaced?' (replaced '+plan.replaced+(plan.solid?', now the solid lead':'')+')':''),...prev.slice(0,12)]);
    return plan.extraMinutes;
  };
  const advanceExplorationTime=(minutes:number,label:string)=>{
    // Every second counts on the clock; only what took a while is worth a line in the log.
    if(minutes>0)advanceClockWithFatigue(minutes,minutes>=TIME_THAT_MATTERS?`${label} (${roughDuration(minutes)}).`:undefined);
  };
  const shownCost=(minutes:number)=>{
    const now=inspectionNow();
    return costWorthShowing(minutes,{
      ...(activeLeadTime?{leadMinutesLeft:remainingLeadMinutes(activeLeadTime,clockNow())}:{}),
      effectMinutesLeft:firstExpiryMinutes(now,[
        ...Object.values(explorationEffects).flatMap(e=>e.state.groups.map(g=>g.duration.kind==='elapsed'?g.duration.expiresAtSeconds:undefined)),
        ...Object.values(partyConditions).flatMap(cs=>cs.map(c=>c.expiresAtSeconds)),
      ]),
    });
  };
  const [gearPcId,setGearPcId]=useState<string|null>(null);
  const canChangeGearHere=!!currentNode&&!!onUpdateCharacter&&canChangeGear(currentNode,showRecoveryBar);
  /** A hero with the expedition's own daily uses and shield damage on the sheet. */
  const packed=(pc:CharacterSheet):CharacterSheet=>({...pc,daily:partyDaily[pc.id]??pc.daily,
    shield:pc.shield&&{...pc.shield,currentHp:partyShieldHp[pc.id]??pc.shield.currentHp,temporaryPatch:(partyShieldPatches[pc.id]??pc.shield.temporaryPatch)?true:undefined}});
  /** Shield damage belongs to the shield, so it changes with the one in use. */
  const adoptGear=(sheet:CharacterSheet)=>{
    setPartyShieldHp(prev=>{const {[sheet.id]:_,...rest}=prev;return sheet.shield?{...rest,[sheet.id]:sheet.shield.currentHp}:rest;});
    setPartyShieldPatches(prev=>({...prev,[sheet.id]:!!sheet.shield?.temporaryPatch}));
    // Losing an item that raised maximum Hit Points cannot leave more than the new maximum.
    setPartyHp(prev=>({...prev,[sheet.id]:Math.min(prev[sheet.id]??sheet.currentHp,sheet.maxHp)}));
  };
  const packs:SessionPacks={purchases:purchasedConsumablesByPc,loot:lootFound,used:consumablesUsedByPc};
  const tradable=(pcId:string)=>{const pc=party.find(p=>p.id===pcId);return pc&&canChangeGearHere&&onUpdateCampaign?tradableItems(packed(pc),packs):[];};
  const handleGiveItem=(fromId:string,toId:string,itemId:string,quantity:number):SessionTrade=>{
    const from=party.find(p=>p.id===fromId),to=party.find(p=>p.id===toId);
    if(!from||!to||!onUpdateCampaign||!canChangeGearHere||nodeNow.current!==currentNodeId||settling||hazard.hazardBusy)return {ok:false,reason:'There is no time to trade here.'};
    const trade=tradeInSession(packed(from),packed(to),itemId,quantity,packs);
    if(!trade.ok)return trade;
    if(trade.purchases)setPurchasedConsumablesByPc(trade.purchases);
    else{
      const sheets=[{...trade.from,daily:from.daily},{...trade.to,daily:to.daily}];
      onUpdateCampaign(prev=>({...prev,expedition:expeditionLedger(prev),roster:prev.roster.map(p=>sheets.find(s=>s.id===p.id)??p)}));
      setPartyDaily(prev=>({...prev,...(trade.to.daily?{[toId]:trade.to.daily}:{})}));
      adoptGear(trade.from);adoptGear(trade.to);
    }
    advanceExplorationTime(.1,trade.note);
    return trade;
  };
  const handleGearChange=(pcId:string,itemId:string,change:GearChange):GearPlan=>{
    const pc=party.find(p=>p.id===pcId);
    if(!pc||!onUpdateCharacter||!canChangeGearHere||nodeNow.current!==currentNodeId||settling||hazard.hazardBusy)return {ok:false,reason:'There is no time to change gear here.'};
    const plan=planGearChange(packed(pc),itemId,change);
    if(!plan.ok)return plan;
    const investmentsUsed=plan.sheet.daily?.investmentsUsed;
    onUpdateCharacter({...plan.sheet,daily:investmentsUsed===undefined?pc.daily:{...pc.daily,investmentsUsed}});
    if(investmentsUsed!==undefined)setPartyDaily(prev=>({...prev,[pcId]:{...(prev[pcId]??pc.daily),investmentsUsed}}));
    adoptGear(plan.sheet);
    advanceExplorationTime(plan.minutes,plan.note);
    return plan;
  };
  const handleKeepUp=(pcId:string,effectId:string,mode:string|undefined)=>{
    const pc=party.find(p=>p.id===pcId);
    if(pc&&canChangeGearHere)onUpdateCharacter?.(keepUp(pc,effectId,mode));
  };
  const {handleSpiritBond,handleSpiritSeverance}=createSessionSpiritActions({party:liveParty,sessionId:session.id,scene:currentNode,availability:currentRestRules.availability,clock:restClock,nowSeconds:()=>campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock}),blocked:()=>nodeNow.current!==currentNodeId||settling||hazard.hazardBusy||!!pendingHazardIssue(simpleHazardStates)||!restrictedAuthority.ok||!!afflictionBoundary.pending||!!afflictionBoundary.error,clockNow,advanceClockWithFatigue,setPartyDaily});
  const previewTravel=(targetId:string)=>{
    const target=session.nodes[routeFor(targetId)?.targetNodeId??targetId];
    return target?sceneTravel(currentNode,target,visitedNodes.includes(target.id),false,liveParty):undefined;
  };
  const waitInScene=(minutes:number)=>{
    if(!currentNode||['combat','chase','influence','infiltration','debrief'].includes(currentNode.type)||currentRestRules.availability==='none')return;
    if(![1,10,30,60].includes(minutes))return;
    advanceExplorationTime(minutes,'Wait');
  };

  const {hazardSearch,handleHazardSearch}=createHazardSearchActions({currentNode,party:effectParty,partyHp,partyConditions,squeezeProgress,simpleHazardStates,setSimpleHazardStates,sessionFlags,hazardSearchRef,addFlagsAndSeeds,advanceExplorationTime,roll:rollD20});

  const grantHotspotLoot = (hs: ExplorationScene['hotspots'][number], pcId: string) => {
    const drops = [...(hs.lootFound ? [hs.lootFound] : []), ...(hs.additionalLootFound ?? [])];
    if (drops.length) {
      setLootFound(prev => [...prev, ...drops.map((drop, index) => ({
        ...drop, id: `hotspot-${session.id}-${currentNode.id}-${hs.id}-${index}`, assignedToPcId: pcId,
      }))]);
    }
    if (hs.goldFoundGp && hs.goldFoundGp > 0) setGoldPurseGp(gp => gp + hs.goldFoundGp!);
  };
  /** Firearms that could shoot this scene's lock open. */
  const lockShotChoices=(hs:ExplorationScene['hotspots'][number])=>lockShots(hs,liveParty,selectedPcId,!!campaign.variantRules?.ammunitionTracking,
    pc=>sessionInventory(pc,purchasedConsumablesByPc[pc.id]??[],lootFound,consumablesUsedByPc[pc.id]??[]).map(r=>r.item));
  const handleInspectHotspot = (scene: ExplorationScene, hsId: string, useAssurance=false, shot?:{pcId:string;weaponId:string}) => {
    if(pendingHazardIssue(simpleHazardStates))return;
    const hs = scene.hotspots.find((h) => h.id === hsId);
    const assurance = hs&&useAssurance ? resolveExplorationAssurance(hs,liveParty,selectedPcId) : undefined;
    if(useAssurance&&!assurance)return;
    const blast=hs&&shot?lockShotChoices(hs).find(s=>s.actor.id===shot.pcId&&s.weaponId===shot.weaponId):undefined;
    if(shot&&!blast)return;
    const check = blast??assurance??(hs ? resolveExplorationCheck(hs, liveParty, selectedPcId) : undefined);
    const actor = check?.actor ?? resolveSkillActor();
    if (nodeNow.current!==scene.id || !hs || hs.utilitySpell || hs.squeeze || !actor || !canParticipate(actor) || resultsNow.current[hsId] || scene.hotspots.some(h=>squeezeNow.current[h.id]?.stuck)) return;
    if(hs.animalEmpathy&&(!check||(partyHp[actor.id]??actor.currentHp)<=0))return;
    if (hs.exclusiveGroup && scene.hotspots.some((other) => other.id !== hsId && other.exclusiveGroup === hs.exclusiveGroup && resultsNow.current[other.id])) return;

    const dice=check&&(check.rolledSkill||check.actionSkill||check.actionLore)?skillDice(actor.id):plainSkillDice(actor.id);
    const result=resolveExplorationAttempt(hs,check,dice.roll,assurance?.fixedTotal,dice.lucky?undefined:comebackPlace());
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

    const trapOutcome=trapAttemptOutcome(scene,hs,result.check?.degree);
    if(trapOutcome==='armed'){
      if(!hs.isSecret)playSfx('miss');
      setTrapRetryNotes(prev=>({...prev,[hsId]:`${resultText} ${scene.trap!.name} is still armed.`}));
      advanceExplorationTime(hotspotMinutes(hs,check?.actor,check?.actionSkill),`Investigate: ${hs.label}`);
      return;
    }
    const sprung=trapOutcome==='sprung'?springSceneTrap(scene,autosavePayload,effectParty,actor.id,dieRollerFromRandom({next:Math.random}),hazard.askHazardReaction):undefined;
    if(sprung)resultText+=' '+describeSprungTrap(scene.trap!,sprung);
    const backlash=springFailureTrap(scene.id,hs,result.check?.degree,autosavePayload,effectParty,actor.id,dieRollerFromRandom({next:Math.random}),hazard.askHazardReaction);
    if(backlash)resultText+=' '+describeSprungTrap(hs.failureTrap!,backlash);
    const follow=resolveKnowledgeFollowUp(hs,check,result.check?.degree,rollD20);
    if(follow)resultText+=' '+follow.narrative;
    if(!claimHotspot(scene,hsId,resultText))return;
    if(result.comeback)recordComeback(actor.id,result.comeback);
    for(const hurt of [sprung,backlash])if(hurt){
      setPartyHp(prev=>({...prev,...hurt.hp}));
      setPartyConditions(prev=>({...prev,...hurt.conditions}));
    }
    if(trapOutcome){
      const xp=sceneTrapXp(scene.trap!,Math.max(...party.map(p=>p.level),1));
      if(xp>0)awardXp({id:'xp-trap-'+scene.id,label:`${scene.trap!.name} — hazard overcome`,xp,category:'combat'});
    }
    const spent=blast?.shots;
    if(spent)setConsumablesUsedByPc(prev=>({...prev,[actor.id]:[...(prev[actor.id]??[]),...Array<string>(spent.quantity).fill(exactConsumableUse(spent.item))]}));
    if(follow){
      setHotspotGmDetails(prev=>({...prev,[hsId]:(prev[hsId]??'')+' · '+follow.name+' ('+follow.skill+'): '+formatSecretRollText(follow.check)}));
      if(follow.succeeded)addFlagsAndSeeds(follow.flag?[follow.flag]:[],follow.seed?[follow.seed]:[]);
    }
    if (succeeded&&!sprung) {
      if(!hs.isSecret)playSfx('hit');
      addFlagsAndSeeds(
        [...(hs.setFlagOnSuccess ? [hs.setFlagOnSuccess] : []), ...(hs.extraFlagsOnSuccess ?? [])],
        hs.noticesSeedId ? [hs.noticesSeedId] : []
      );
      grantHotspotLoot(hs, actor.id);
    } else {
      if(!hs.isSecret)playSfx('miss');
      if(hotspotYieldsLoot(hs,succeeded,!!sprung))grantHotspotLoot(hs, actor.id);
    }

    const minutes=blast?0.1:result.attemptMinutes??hotspotMinutes(hs,check?.actor,check?.actionSkill);
    const paid=(!check||!result.check||useAssurance||blast||!settleExplorationInspection(actor,hs.checkAction,minutes))?minutes:0;
    const duration=paid+(follow?.check?.degree?0.1:0);
    const extra=succeeded&&check&&result.check?settleAuthoredLead(actor,hs,duration):0;
    advanceExplorationTime(duration+extra,`Investigate: ${hs.label}`);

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
    addFlagsAndSeeds([...(hs.setFlagOnSuccess?[hs.setFlagOnSuccess]:[]),...(hs.extraFlagsOnSuccess??[])],hs.noticesSeedId?[hs.noticesSeedId]:[]);
    grantHotspotLoot(hs, pc.id);

  };

  const utilityActor = (pc: CharacterSheet) => ({
    ...pc, spellcasters: partyCasters[pc.id] ?? pc.spellcasters,
    focusPointsCurrent: partyFocus[pc.id] ?? pc.focusPointsCurrent, daily: partyDaily[pc.id] ?? pc.daily,
  });
  const utilityChoices = (hs: ExplorationScene['hotspots'][number]) => {
    const spec = hs.utilitySpell;
    if (!spec || (spec.maxTargets !== undefined && party.length > spec.maxTargets)) return [];
    return liveParty.flatMap(pc => canParticipate(pc)?authoredUtilitySpellOptions(utilityActor(pc),spec).map(choice=>({pc,...choice})):[]);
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
    addFlagsAndSeeds([...(hs.setFlagOnSuccess ? [hs.setFlagOnSuccess] : []), ...(hs.extraFlagsOnSuccess ?? [])], hs.noticesSeedId ? [hs.noticesSeedId] : []);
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

    const dice=opt.skill?skillDice(actor.id):plainSkillDice(actor.id);
    const outcome=resolveDialogueNarration(opt,actor,dialogueSpeakers(opt),actor.id,dice.roll,dice.lucky?undefined:comebackPlace());
    if(!outcome)return;
    if(outcome.comeback)recordComeback(actor.id,outcome.comeback);
    const {text,succeeded,secret,gmDetail}=outcome;

    if (opt.choice && choiceRecorded(opt.choice, succeeded)) {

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

    const minutes=outcome.attemptMinutes??dialogueMinutes(opt,actor,outcome.actionSkill);
    const paid=settleExplorationInspection(actor,opt.checkAction,minutes)?0:minutes;
    const extra=settleAuthoredLead(actor,opt,paid,true);
    advanceExplorationTime(paid+extra,`Conversation: ${turn.speakerName}`);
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
      if (scene.contest) {
        const result = settleContest(scene.contest, convTranscript, liveParty, rollD20);
        addFlagsAndSeeds(result.flags, []);
        nextEntries.push({ speaker: scene.title, text: result.text, isNarrator: true });
      }
    }

    setConvTranscript((prev) => [...prev, ...nextEntries]);
  };

  const reflection = selectReflectionQuestion(session, sessionFlags, storyChoices);

  const buildReflectionNotes = () => buildSessionReflectionNotes(party, session, reflectionAnswers, reflection);

  const buildCompletedRecord = (debrief: DebriefScene) => buildCompletedSessionRecord({ campaign, session, party, visitedLeadIds, noticedSeeds, totalEarnedXp, lootFound, purchasedConsumablesByPc, consumablesUsedByPc, sessionFlags, trialActiveMs, trialTimingPartial, xpLedger, visitedNodes, adjudicationNotes, storyChoices, reflection }, debrief);

  if(afflictionBoundary.error)return {ok:false as const,element:<div role="alert" className="p-6 space-y-3"><p>Disease settlement failed: {afflictionBoundary.error}. Progress was not overwritten.</p><button type="button" onClick={onExitToLodge}>Return to Grand Lodge</button></div>};
  if(afflictionBoundary.pending)return {ok:false as const,element:<div role="status" className="p-6">Resolving elapsed disease stages…</div>};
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

  return {ok:true as const,context:{ readiedFortune, setReadiedFortune, skillDice, restSurroundings, toggleRestSurroundings, campaign, session, party, liveParty, onUpdateCharacter, onUpdateExplorationActivity, onCompleteSession, onExitToLodge, onRestoreRest, restAutosaveWarning, EXPLORATION_ACTIVITIES, EXPLORATION_ACTIVITY_HINTS, longPressProps, dmMode, trialActiveMs, trialTimingPartial, visitedLeadIds, timeSegmentsUsed, activeLeadTime, sessionFlags, noticedSeeds, adjudicationNotes, setAdjudicationNotes, consumablesUsedByPc, setConsumablesUsedByPc, lootFound, setLootFound, partyHp, setPartyHp, partyCompanionHp, setPartyCompanionHp, partyFocus, setPartyFocus, partyCasters, setPartyCasters, restrictedAuthority, partyDaily, setPartyDaily, comebackPlace, recordComeback, partyHeroPoints, setPartyHeroPoints, partyConditions, setPartyConditions, partyCompiledEffects,setPartyCompiledEffects,battleMedicineImmunity, setBattleMedicineImmunity, fightersByNode, setFightersByNode, creatureTemplatesByNode, setCreatureTemplatesByNode, enemyDifficulty, setEnemyDifficulty, partyShieldHp, setPartyShieldHp,partyShieldPatches,setPartyShieldPatches, restClock, setRestClock, dailyPrep, setDailyPrep, confirmDailyRest, setConfirmDailyRest, showRecoveryBar, setShowRecoveryBar, recoveryLog, confirmRestart, setConfirmRestart, selectedPcId, setSelectedPcId, hotspotResults, squeezeProgress, hazardSearch, handleHazardSearch, ...hazard, trapRetryNotes, hotspotGmDetails, discoveredMarkerIds, xpLedger, goldPurseGp, setGoldPurseGp, purchasedConsumablesByPc, showOutfitter, setShowOutfitter, openOutfitter, outfitterPcId, setOutfitterPcId, showXpDrawer, setShowXpDrawer, awardXp, totalEarnedXp, handleDiscoverMarker, handleBuySupply, handleRefundSupply, convTurnId, convTranscript, setConvTranscript, convCompleted, askedOptionIds, storyChoices, sessionNotes, setSessionNotes, reflectionAnswers, setReflectionAnswers, downtimeProgress, setDowntimeProgress, showSquadDossier, setShowSquadDossier, showExplorationBar, setShowExplorationBar, showDebriefDeltas, setShowDebriefDeltas, showHubLeadCards, setShowHubLeadCards, copiedHandoff, setCopiedHandoff, handleRestartSession, currentNode, isAutoBest, activePc, resolveSkillActor, dialogueCheck, dialogueActor, dialogueSpeakers, renderAvatar, resolveNpcPortrait, avgLevel, subtierTemplate, routeFor, navigateToNode, addFlagsAndSeeds, claimChallengeCompletion, claimCombatVictory, allKnownChoices, recordStoryChoice, optionAvailability, handleGrantExplorationExtras, inlineDialogueResults,setInlineDialogueResults,...recovery, freeExplorationInspection, advanceExplorationTime, handleSpiritBond, handleSpiritSeverance, shownCost, gearPcId, setGearPcId, canChangeGearHere, handleGearChange, handleGiveItem, tradable, handleKeepUp, previewTravel, waitInScene, handleInspectHotspot, lockShotChoices, handleSqueeze, utilityChoices, handleUtilitySpell, handleSelectLead, handleDialogueOption, giftNotices, setGiftNotices, reflection, buildReflectionNotes, buildCompletedRecord, isCombatScene, highestPartyLevel, canAccessOutfitter }};
}

export type SessionRunnerViewContext = Extract<ReturnType<typeof useSessionRunnerController>,{ok:true}>['context'];
import {SessionVitalityGate,needsSessionVitalityGate} from './SessionVitalityGate';
import { SessionContextBar } from './SessionContextBar';
import { PlayBar } from './PlayBar';
import { SessionGiftNotice } from './SessionGiftNotice';
import { SessionXpLedger } from './SessionXpLedger';
import { SessionOutfitterView } from './SessionOutfitterView';
import { SessionRecoveryView } from './SessionRecoveryView';
import { SessionGearSheet } from './SessionGearSheet';
import { SessionExplorationView } from './SessionExplorationView';
import { SessionFortuneBar } from './SessionFortuneBar';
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
  // These screens must be settled before anything else, so their bar offers only the way out.
  const wayOut=<PlayBar onBack={context.onExitToLodge} backLabel="Pause to Lodge" title={context.currentNode.title} subtitle={`S${context.session.sessionNumber}: ${context.session.title}`}/>;
  if(context.hazardBusy||context.pendingHazard||context.activeHazard)return <>{wayOut}<SessionHazardGate context={context}/></>;
  if(needsSessionVitalityGate(context))return <>{wayOut}<SessionVitalityGate context={context}/></>;
  if(context.dailyPrep)return <>{wayOut}{context.restAutosaveWarning&&<p role="alert">{context.restAutosaveWarning}</p>}<DailyPreparationsPanel characters={context.party.map(p=>({...p,spellcasters:context.partyCasters[p.id]??p.spellcasters,daily:context.partyDaily[p.id]??p.daily}))} mode="daily" restSummary={context.dailyPrep.summary} onSave={context.handleSaveDailyPrep} onClose={()=>context.setDailyPrep(null)}/></>;
  return (<>
    <SessionContextBar context={context}/>
    <div
      className={
        isCombatScene
          ? 'max-w-[1440px] mx-auto px-1.5 sm:px-4 py-1 pb-1.5 space-y-1.5'
          : 'max-w-[1440px] mx-auto px-2 md:px-5 py-2 pb-4 space-y-2.5'
      }
    >
      {context.restAutosaveWarning&&<p role="alert" className="text-red-400 text-xs">{context.restAutosaveWarning}</p>}

      <SessionGiftNotice context={context}/>

      <SessionXpLedger context={context}/>

      <SessionOutfitterView context={context}/>

      <SessionGearSheet context={context}/>

      <SessionRecoveryView context={context}/>

      <SessionFortuneBar context={context}/>

      <SessionExplorationView context={context}/>

      <SessionHubView context={context}/>

      <SessionConversationView context={context}/>

      <SessionChallengeViews context={context}/>

      <SessionCombatView context={context}/>

      <SessionDowntimeView context={context}/>

      <SessionDebriefView context={context}/>
    </div>
  </>);
};
