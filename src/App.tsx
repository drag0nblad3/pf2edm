import {canParticipate} from './lib/campaigns/challengeChecks';
import {incomeAssuranceTotal} from './lib/campaigns/earnIncome';
import { rebaseSavedAssets } from './lib/assetPaths';
import { recoverDuringDowntime, DOWNTIME_PROJECTS, DowntimeProject, getDowntimeBudget, settleDowntimeActivity } from './lib/campaignDowntime';
import React, { useRef, useState } from 'react';
import {useCampaignPersistence} from './lib/campaigns/useCampaignPersistence';
import {campaignStorage,replaceCampaignStorage} from './lib/campaigns/indexedSaveStorage';
import {persistCampaignStore} from './lib/campaigns/storageKeys';
import {clearSessionProgress} from './lib/campaigns/sessionProgress';
import {usesMilestoneAdvancement,campaignLevelReady,advanceToCampaignMilestone} from './lib/campaigns/milestoneAdvancement';
import { applyClassSpellRules } from './lib/spellcasting';
import {recordGeneralCreation,validCampaignGeneralAcquisitions} from './lib/rules/integration/campaignGeneralAcquisitions';
import type {ReviewedFeatAcquisition} from './lib/rules/integration/persistedFeatSources';
import type {CharacterBuilderDraft} from './lib/pf2eBuilderData';
import type {RestrictedSpellSelection} from './lib/rules/integration/reviewedRestrictedSpellAcquisition';
import {createCombinedCampaignCharacter} from './lib/rules/integration/combinedCampaignAcquisitions';
import {replaceRestrictedSpellRosterMember,removeRestrictedSpellRosterMember,validateRestrictedSpellCampaign} from './lib/rules/integration/restrictedSpellJournal';
import {hasRestrictedSpellCandidate} from './lib/rules/integration/restrictedSpellAuthority';
import {useDmMode} from './lib/dmMode';
import {
  CampaignState,
  CharacterSheet,
  CompletedSessionRecord,
  ConsumableItem,
  DebriefScene,
  DowntimeActivityRecord,
  ExplorationActivity,
  SessionCompletionExtras,
  SessionModule,
  SkillKey,
} from './types/pf2e';
import { createCampaignState } from './data/campaigns/factory';
import { supportsGeneratedSessions } from './data/campaigns/definitions';
import { sanitizeAndMigrateSlot, clearCampaignScopedSessionStorage } from './lib/campaigns/campaignStore';
import {vaultConsumable} from './lib/campaigns/sessionInventory';
import { merchantStock, nextMerchantSession, merchantEquipmentLoot, type MerchantOffer } from './lib/merchantStock';
import {
  applyPf2eLevelUp,
  EarnIncomeResult,
  formatGpAmount,
  migrateCampaignState,
  runEarnIncomeCheck,
  vaultResaleGp,
  incomeSkillData,
  type IncomeSkill,
  settleCompletedSession,
} from './lib/campaignEngine';
import { prepareSessionAndPartyTokens } from './lib/sessionPrep';
import {
  executeFundamentalRuneTransfer,
  RuneTransferRequest,
  RuneTransferResult,
} from './lib/runeTransfer';
import {
  buildRoadmapSessionModule,
  findNextRoadmapSessionInfo,
  findRoadmapChapterByNumber,
} from './lib/roadmapSessionBuilder';
import { AppView, TopBar } from './components/TopBar';
import { CampaignHub, NewCampaignSlotOptions } from './components/CampaignHub';
import { RosterManager } from './components/RosterManager';
import { SessionRunner } from './components/SessionRunner';
import { StandaloneArena } from './components/StandaloneArena';
import { InspectProvider } from './components/InspectOverlay';
import { OfflineIndicator } from './components/PWAInstallButton';
import { sliceCharacterFromBlueprint } from './lib/pathbuilderParser';

export default function App() {
  const {dmMode}=useDmMode();
  const [activeView, setActiveView] = useState<AppView>('lodge');
  const [openImportModal, setOpenImportModal] = useState(false);
  const {store,setStore,storageWarning,backupNotice,exportDevice,importDevice}=useCampaignPersistence(()=>setActiveView('lodge'));
  const campaign=store.campaigns.find(c=>c.id===store.activeCampaignId)??store.campaigns[0];

  const updateActiveCampaign = (updater: (prev: CampaignState) => CampaignState) => {
    setStore((prevStore) => {
      const targetId = prevStore.activeCampaignId;
      return {
        ...prevStore,
        campaigns: prevStore.campaigns.map((slot) => {
          if (slot.id !== targetId) return slot;
          const next = updater(slot);
          if(!validateRestrictedSpellCampaign(next).ok)return slot;
          return {
            ...next,
            reviewedGeneralAcquisitions:validCampaignGeneralAcquisitions(next),
            lastPlayedAt: new Date().toISOString(),
          };
        }),
      };
    });
  };

  const activeParty = campaign.roster.filter((c) => campaign.activePartyIds.includes(c.id));
  const activeSession = campaign.sessions.find((s) => s.id === campaign.activeSessionId) ?? null;
  const latestSession = activeSession ?? campaign.sessions[campaign.sessions.length - 1] ?? null;
  const targetCampaignLevel =
    latestSession?.levelRange.min ??
    (activeParty.length > 0 ? Math.max(...activeParty.map((p) => p.level)) : 2);


  const handleSelectCampaignSlot = (campaignId: string) => {
    setStore((prev) => {
      if (!prev.campaigns.some((c) => c.id === campaignId)) return prev;
      return {
        ...prev,
        activeCampaignId: campaignId,
      };
    });
  };

  const handleCreateCampaignSlot = (options: NewCampaignSlotOptions) => {
    const fresh = createCampaignState(options.campaignDefinitionId, options.campaignTitle);
    const allIconics = fresh.roster;
    const slotNum = store.campaigns.length + 1;
    const cleanName =
      options.partyName.trim() ||
      (options.mode === 'custom_empty'
        ? `Custom Party #${slotNum}`
        : options.mode === 'clone_roster'
        ? `${campaign.partyName || 'Pathfinder Squad'} (New Run)`
        : `Pathfinder Party #${slotNum}`);

    let nextRoster: CharacterSheet[] = [];
    let nextActiveIds: string[] = [];

    if (options.mode === 'pick_iconics') {
      const pickedIds = (options.selectedIconicIds ?? []).slice(0, 4);
      const pickedSet = new Set(pickedIds);
      nextActiveIds = pickedIds;
      nextRoster = options.includeReserveIconics
        ? allIconics
        : allIconics.filter((c) => pickedSet.has(c.id));
    } else if (options.mode === 'custom_empty') {
      nextRoster = options.includeReserveIconics ? allIconics : [];
      nextActiveIds = [];
    } else {
      // clone_roster: copy current slot's heroes reset for a fresh Session 1 chronicle
      nextRoster = campaign.roster.map((pc) => ({
        ...pc,
        currentHp: pc.maxHp,
        focusPointsCurrent: pc.focusPointsMax,
        sessionsPlayed: [],
        downtimeCompletedSession: undefined,
        downtimeUsage: undefined,
      }));
      nextActiveIds = [...campaign.activePartyIds];
    }

    const newSlot: CampaignState = {
      ...fresh,
      id: `camp-slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      partyName: cleanName,
      lastPlayedAt: new Date().toISOString(),
      roster: nextRoster.map(applyClassSpellRules),
      activePartyIds: nextActiveIds,
      variantRules: { freeArchetype: Boolean(options.freeArchetype) },
    };

    setStore((prev) => ({
      activeCampaignId: newSlot.id,
      campaigns: [newSlot, ...prev.campaigns],
    }));

    if (options.mode === 'custom_empty') {
      setOpenImportModal(true);
      setActiveView('roster');
    } else if (options.mode === 'pick_iconics' && nextActiveIds.length < 4) {
      setActiveView('roster');
    }
  };

  const handleRenameCampaignSlot = (campaignId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setStore((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((slot) =>
        slot.id === campaignId ? { ...slot, partyName: trimmed } : slot
      ),
    }));
  };

  const handleSetFreeArchetype = (campaignId: string, enabled: boolean) => {
    setStore((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((slot) =>
        slot.id === campaignId
          ? { ...slot, variantRules: { ...(slot.variantRules ?? {}), freeArchetype: enabled } }
          : slot
      ),
    }));
  };

  const handleDeleteCampaignSlot = (campaignId: string) => {
    clearCampaignScopedSessionStorage(campaignId,campaignStorage);
    setStore((prev) => {
      const remaining = prev.campaigns.filter((c) => c.id !== campaignId);
      if (remaining.length === 0) {
        const base = createCampaignState();
        const fresh: CampaignState = {
          ...base,
          roster: base.roster.map(applyClassSpellRules),
          partyName: 'Pathfinder Iconics',
          lastPlayedAt: new Date().toISOString(),
        };
        return { activeCampaignId: fresh.id, campaigns: [fresh] };
      }
      const nextActiveId =
        prev.activeCampaignId === campaignId ? remaining[0].id : prev.activeCampaignId;
      return {
        activeCampaignId: nextActiveId,
        campaigns: remaining,
      };
    });
  };

  const handleRestoreCampaignBackup = (restored: CampaignState) => {
    const copy = store.campaigns.some(c=>c.id===restored.id) ? {...restored,id:crypto.randomUUID(),partyName:(restored.partyName || restored.campaignTitle)+' (restored)'} : restored;
    const migrated = sanitizeAndMigrateSlot(copy,store.campaigns.length,false,campaignStorage);
    setStore((prev) => {
      const existsIdx = prev.campaigns.findIndex((c) => c.id === migrated.id);
      if (existsIdx >= 0) {
        const nextList = [...prev.campaigns];
        nextList[existsIdx] = { ...migrated, lastPlayedAt: new Date().toISOString() };
        return {
          activeCampaignId: migrated.id,
          campaigns: nextList,
        };
      }
      return {
        activeCampaignId: migrated.id,
        campaigns: [{ ...migrated, lastPlayedAt: new Date().toISOString() }, ...prev.campaigns],
      };
    });
  };


  // Stage outside the React state updater: a human approval prompt must not
  // replay if React retries an updater. Commit both journals and roster together.
  const handleCreateRestricted = (draft:CharacterBuilderDraft,pick:RestrictedSpellSelection):
    {ok:true;id:string}|{ok:false;reason:string} => {
    if(!dmMode)return {ok:false,reason:'Enable DM Mode and ask the GM to review access and the selected source before creating this character.'};
    const staged=createCombinedCampaignCharacter(campaign,draft,pick,request=>{
      const source=request.kind==='curriculum'?request.schoolId:request.deityId+' / '+request.choice;
      const accepted=window.confirm('GM review required (not automatic rules verification).\nCharacter: '+draft.name+
        '\nOwner: '+request.ownerId+'\nClass: '+draft.className+' / '+draft.subclassName+' / level '+draft.level+
        '\nSelected source: '+source+'\nFeature: '+request.featureId+'\nSource revision: '+request.revision+
        '\nConfirm that you independently checked acquisition, choice and access for this character. Cancel if not reviewed.');
      return accepted?request:undefined;
    });
    if(!staged.ok)return {ok:false,reason:'Restricted creation rejected: '+staged.reason};
    const id=staged.character.id;
    setStore(prev=>{
      if(prev.activeCampaignId!==campaign.id||prev.campaigns.find(c=>c.id===campaign.id)!==campaign)return prev;
      const next={...staged.state,lastPlayedAt:new Date().toISOString(),
        activePartyIds:campaign.activePartyIds.length<4?[...campaign.activePartyIds,id]:campaign.activePartyIds};
      return {...prev,campaigns:prev.campaigns.map(c=>c.id===campaign.id?next:c)};
    });
    return {ok:true,id};
  };

  const handleAddCharacter = (char: CharacterSheet, approvals:readonly ReviewedFeatAcquisition[] = []) => {
    if(char.spellcasters.some(hasRestrictedSpellCandidate)){
      window.alert('Restricted acquisitions must be created through the reviewed native builder, not imported as a character sheet.');return;
    }
    const stipendGp =
      typeof char.startingWealthStipendGp === 'number' && char.startingWealthStipendGp > 0
        ? char.startingWealthStipendGp
        : 0;
    const persistedChar: CharacterSheet =
      stipendGp > 0 ? { ...char, startingWealthStipendGp: undefined } : char;

    updateActiveCampaign((prev) => {
      const nextTreasury =
        stipendGp > 0
          ? Math.round(((prev.treasuryGp ?? 24) + stipendGp) * 100) / 100
          : prev.treasuryGp;
      const nextDowntimeLog =
        stipendGp > 0
          ? [
              {
                id: `dt-stipend-${Date.now()}`,
                timestamp: new Date().toISOString(),
                afterSessionNumber: prev.completedSessions.length,
                characterId: persistedChar.id,
                characterName: persistedChar.name,
                activityType: 'vault_sale' as const,
                summary: `${persistedChar.name} imported with out-of-band gear cleared; credited +${formatGpAmount(stipendGp)} Level ${persistedChar.level} starting wealth stipend to Campaign Treasury.`,
                goldDeltaGp: stipendGp,
              },
              ...(prev.downtimeLog ?? []),
            ].slice(0, 40)
          : prev.downtimeLog;

      const nextRoster=[...prev.roster,applyClassSpellRules(persistedChar)];
      const reviewedGeneralAcquisitions=recordGeneralCreation({...prev,roster:nextRoster},persistedChar,approvals);
      return {
        ...prev,
        treasuryGp: nextTreasury,
        downtimeLog: nextDowntimeLog,
        reviewedGeneralAcquisitions,
        roster: nextRoster,
        activePartyIds:
          prev.activePartyIds.length < 4
            ? [...prev.activePartyIds, persistedChar.id]
            : prev.activePartyIds,
      };
    });
  };

  const handleSyncPartyBlueprintsToLevel = (targetLevel: number) => {
    updateActiveCampaign((prev) => ({
      ...prev,
      roster: prev.roster.map((c) => {
        if(usesMilestoneAdvancement(prev))return prev.activePartyIds.includes(c.id)&&c.pathbuilderBlueprint?advanceToCampaignMilestone(prev,c,targetLevel):c;
        if (
          prev.activePartyIds.includes(c.id) &&
          c.pathbuilderBlueprint &&
          targetLevel >= 1 &&
          targetLevel <= c.pathbuilderBlueprint.sourceLevel &&
          c.level !== targetLevel
        ) {
          return applyClassSpellRules(sliceCharacterFromBlueprint(c, targetLevel));
        }
        return c;
      }),
    }));
  };

  const handleUpdateCharacter = (updated: CharacterSheet) => {
    const normalized=applyClassSpellRules(updated);
    const checked=replaceRestrictedSpellRosterMember(campaign,normalized);
    if(!checked.ok){window.alert('Character update rejected: '+checked.reason);return;}
    updateActiveCampaign(prev=>{
      const result=replaceRestrictedSpellRosterMember(prev,normalized);
      return result.ok?result.state:prev;
    });
  };

  const handleDeleteCharacter = (id: string) => {
    const checked=removeRestrictedSpellRosterMember(campaign,id);
    if(!checked.ok){window.alert('Character deletion rejected: '+checked.reason);return;}
    updateActiveCampaign(prev=>{
      const result=removeRestrictedSpellRosterMember(prev,id);
      if(!result.ok)return prev;
      // Legacy campaigns without a journal do not need an empty one.
      return {...result.state,restrictedSpellJournal:prev.restrictedSpellJournal?result.state.restrictedSpellJournal:undefined,
        activePartyIds:prev.activePartyIds.filter(pid=>pid!==id)};
    });
  };

  const handleTogglePartyMember = (id: string) => {
    updateActiveCampaign((prev) => {
      const isIn = prev.activePartyIds.includes(id);
      if (isIn) {
        return { ...prev, activePartyIds: prev.activePartyIds.filter((pid) => pid !== id) };
      }
      if (prev.activePartyIds.length >= 4) return prev;
      return { ...prev, activePartyIds: [...prev.activePartyIds, id] };
    });
  };


  const handlePrepareSessionTokens = (sessionId: string): { totalTokens: number; newlyGenerated: number } => {
    const targetSession = campaign.sessions.find((s) => s.id === sessionId);
    if (!targetSession) return { totalTokens: 0, newlyGenerated: 0 };

    const result = prepareSessionAndPartyTokens(activeParty, targetSession);
    const updatedById = new Map(result.updatedParty.map((pc) => [pc.id, pc]));

    updateActiveCampaign((prev) => ({
      ...prev,
      roster: prev.roster.map((c) => updatedById.get(c.id) ?? c),
      sessions: prev.sessions.map((s) => (s.id === sessionId ? result.preparedSession : s)),
    }));

    return {
      totalTokens: result.totalTokens,
      newlyGenerated: result.newlyGenerated,
    };
  };

  const handleStartSession = (sessionId: string) => {
    const targetSession = campaign.sessions.find((s) => s.id === sessionId);
    if (targetSession) {
      const targetLevel = targetSession.levelRange.min;
      const syncedParty = activeParty.map((pc) => {
        if(usesMilestoneAdvancement(campaign))return advanceToCampaignMilestone(campaign,pc,targetLevel);
        if (
          pc.pathbuilderBlueprint?.autoSyncLevel &&
          pc.level !== targetLevel &&
          targetLevel >= 1 &&
          targetLevel <= pc.pathbuilderBlueprint.sourceLevel
        ) {
          return sliceCharacterFromBlueprint(pc, targetLevel);
        }
        return pc;
      });
      const result = prepareSessionAndPartyTokens(syncedParty, targetSession);
      const updatedById = new Map(result.updatedParty.map((pc) => [pc.id, pc]));
      updateActiveCampaign((prev) => ({
        ...prev,
        roster: prev.roster.map((c) => updatedById.get(c.id) ?? c),
        sessions: prev.sessions.map((s) => (s.id === sessionId ? result.preparedSession : s)),
        activeSessionId: sessionId,
      }));
    } else {
      updateActiveCampaign((prev) => ({ ...prev, activeSessionId: sessionId }));
    }
    setActiveView('session');
  };

  const handleImportNextSession = (newSession: SessionModule) => {
    newSession = rebaseSavedAssets(newSession);
    const prepped = prepareSessionAndPartyTokens(activeParty, newSession);
    const updatedById = new Map(prepped.updatedParty.map((pc) => [pc.id, pc]));
    updateActiveCampaign((prev) => {
      const nextSessions = [
        ...prev.sessions.filter((s) => s.id !== newSession.id),
        prepped.preparedSession,
      ].sort((a, b) => a.sessionNumber - b.sessionNumber);
      return migrateCampaignState({
        ...prev,
        roster: prev.roster.map((c) => updatedById.get(c.id) ?? c),
        sessions: nextSessions,
        foreshadowingLedger: [
          ...prev.foreshadowingLedger,
          ...newSession.foreshadowingSeeds.filter(
            (ns) => !prev.foreshadowingLedger.some((existing) => existing.id === ns.id)
          ),
        ],
      });
    });
  };

  const handleUpdateExplorationActivity = (pcId: string, activity: ExplorationActivity) => {
    updateActiveCampaign((prev) => ({
      ...prev,
      roster: prev.roster.map((c) => (c.id === pcId ? { ...c, explorationActivity: activity } : c)),
    }));
  };

  const prepareAndLaunchSessionOnState = (
    prev: CampaignState,
    targetSessionNumber: number,
    autoAdvanceLevel: boolean
  ): CampaignState => {
    let targetSession = prev.sessions.find((s) => s.sessionNumber === targetSessionNumber);
    let addedNewSession = false;

    if (!targetSession) {
      if (!supportsGeneratedSessions(prev)) return prev;
      const chapter = findRoadmapChapterByNumber(prev, targetSessionNumber);
      if (!chapter) return prev;
      targetSession = buildRoadmapSessionModule(chapter, prev);
      addedNewSession = true;
    }

    const targetLevel = targetSession.levelRange.min;
    const prevActiveParty = prev.roster.filter((c) => prev.activePartyIds.includes(c.id));

    const leveledParty = prevActiveParty.map((pc) => {
      if(usesMilestoneAdvancement(prev))return advanceToCampaignMilestone(prev,pc,targetLevel);
      if (
        pc.pathbuilderBlueprint &&
        targetLevel >= 1 &&
        targetLevel <= pc.pathbuilderBlueprint.sourceLevel &&
        pc.level !== targetLevel
      ) {
        return applyClassSpellRules(sliceCharacterFromBlueprint(pc, targetLevel));
      }
      if (autoAdvanceLevel && pc.level < targetLevel) {
        let cur = pc;
        while (cur.level < targetLevel) {
          const next=applyPf2eLevelUp(cur);
          if(next.level<=cur.level)break;
          cur=next;
        }
        return cur;
      }
      return pc;
    });

    const prepped = prepareSessionAndPartyTokens(leveledParty, targetSession);
    const updatedById = new Map(prepped.updatedParty.map((pc) => [pc.id, pc]));

    const nextSessions = addedNewSession
      ? [...prev.sessions.filter((s) => s.id !== prepped.preparedSession.id), prepped.preparedSession].sort(
          (a, b) => a.sessionNumber - b.sessionNumber
        )
      : prev.sessions.map((s) =>
          s.id === prepped.preparedSession.id ? prepped.preparedSession : s
        );

    const nextSeeds = [
      ...prev.foreshadowingLedger,
      ...prepped.preparedSession.foreshadowingSeeds.filter(
        (ns) => !prev.foreshadowingLedger.some((existing) => existing.id === ns.id)
      ),
    ];

    return {
      ...prev,
      roster: prev.roster.map((c) => updatedById.get(c.id) ?? c),
      sessions: nextSessions,
      foreshadowingLedger: nextSeeds,
      activeSessionId: prepped.preparedSession.id,
    };
  };

  const handleContinueToNextSession = (targetSessionNumber?: number) => {
    const nextInfo =
      typeof targetSessionNumber === 'number'
        ? { sessionNumber: targetSessionNumber }
        : findNextRoadmapSessionInfo(campaign);
    if (!nextInfo) return;
    updateActiveCampaign((prev) =>
      prepareAndLaunchSessionOnState(prev, nextInfo.sessionNumber, true)
    );
    setActiveView('session');
  };

  const settlementBusy = useRef(false);
  const handleCompleteSession = async (
    record: CompletedSessionRecord,
    newFlags: string[],
    noticedSeedIds: string[],
    reputationGain: { faction: DebriefScene['factionAffected']; amount: number },
    survivingHp: Record<string, number>,
    extras?: SessionCompletionExtras,
    options?: { continueToNextSession?: boolean }
  ) => {
    if(settlementBusy.current || campaign.activeSessionId!==record.sessionId || campaign.completedSessions.some(c=>c.sessionId===record.sessionId))return;
    settlementBusy.current=true;
    try {
      const prev=campaign;
      const settled = settleCompletedSession(
        prev,
        record,
        newFlags,
        noticedSeedIds,
        reputationGain,
        survivingHp,
        extras
      );
      const withSeeds: CampaignState = {
        ...settled,
        foreshadowingLedger: settled.foreshadowingLedger.map((seed) => {
          if (noticedSeedIds.includes(seed.id)) {
            return { ...seed, status: 'noticed' as const };
          }
          if (record.missedSeeds.includes(seed.id) && seed.status === 'seeded') {
            return { ...seed, status: 'missed' as const };
          }
          return seed;
        }),
      };

      const nextInfo=options?.continueToNextSession ? findNextRoadmapSessionInfo(withSeeds,record.sessionNumber) : null;
      const next=nextInfo ? prepareAndLaunchSessionOnState(withSeeds,nextInfo.sessionNumber,true) : withSeeds;
      if(!validateRestrictedSpellCampaign(next).ok)throw Error('Campaign resource validation rejected session settlement');
      const finalized={...next,reviewedGeneralAcquisitions:validCampaignGeneralAcquisitions(next),lastPlayedAt:new Date().toISOString()};
      const nextStore={...store,campaigns:store.campaigns.map(slot=>slot.id===campaign.id?finalized:slot)};
      await replaceCampaignStorage(draft=>{
        persistCampaignStore(nextStore,draft);
        clearSessionProgress(campaign.id,record.sessionId,draft,true);
      });
      setStore(nextStore);
      setActiveView(nextInfo && finalized.activeSessionId ? 'session' : 'lodge');
    } catch(error){
      window.alert('Session settlement was not completed. Your checkpoint is retained. '+String(error));
    } finally {settlementBusy.current=false;}
  };


  const handleEarnIncome = (
    pcId: string,
    skill: IncomeSkill,
    taskLevel: number,
    days: number,useAssurance=false
  ): EarnIncomeResult | null => {
    const pc = campaign.roster.find((c) => c.id === pcId);
    if (!pc||campaign.activeSessionId||!canParticipate(pc)||!Number.isSafeInteger(taskLevel)||taskLevel<0||taskLevel>Math.min(20,pc.level)||(useAssurance&&incomeAssuranceTotal(pc,skill)===undefined))return null;
    const { sessionNumber: afterSessionNumber, remaining: availableDays, used } = getDowntimeBudget(campaign, pc);
    if (afterSessionNumber === 0 || !Number.isInteger(days) || days < 1 || days > availableDays || !((incomeSkillData(pc, skill)?.profRank ?? 0) >= 2)) return null;

    const result = runEarnIncomeCheck(pc,skill,taskLevel,days,afterSessionNumber,useAssurance);
    updateActiveCampaign(prev=>settleDowntimeActivity(prev,result.record,used));
    return result;
  };

  const handleRecordDowntimeProject = (pcId: string, kind: DowntimeProject, days: number, description: string): boolean => {
    const pc = campaign.roster.find(c => c.id === pcId);
    if (!pc || campaign.activeSessionId || !DOWNTIME_PROJECTS.includes(kind) || (kind==='Recovery'?recoverDuringDowntime(pc,days)===pc:!description.trim()) || !Number.isInteger(days) || days < 1 || days > getDowntimeBudget(campaign, pc).remaining) return false;
    const expected=getDowntimeBudget(campaign,pc);
    updateActiveCampaign(prev => {
      const current = prev.roster.find(c => c.id === pcId);
      if (!current) return prev;
      const budget = getDowntimeBudget(prev, current);
      if (days > budget.remaining||budget.used!==expected.used||budget.sessionNumber!==expected.sessionNumber) return prev;
      const entry: DowntimeActivityRecord = {
        id: `project-${Date.now()}-${pcId}`, timestamp: new Date().toISOString(), afterSessionNumber: budget.sessionNumber,
        characterId: pcId, characterName: current.name, activityType:'downtime_project',projectKind:kind,daysSpent:days,
        summary:kind==='Recovery'?`${current.name} rested ${days}d.`:`${current.name} reserved ${days}d for ${kind}: ${description.trim().slice(0,240)} (GM adjudication required).`
      };
      return settleDowntimeActivity(prev,entry,budget.used);
    });
    return true;
  };

  const handleLevelUpCharacter = (pcId: string) => {
    updateActiveCampaign((prev) => {
      const target = prev.roster.find((c) => c.id === pcId);
      if (!target || !campaignLevelReady(prev,target)) return prev;
      const upgraded=usesMilestoneAdvancement(prev)?advanceToCampaignMilestone(prev,target,target.level+1):applyPf2eLevelUp(target);
      if(upgraded.level===target.level)return prev;
      const entry: DowntimeActivityRecord = {
        id: `dt-lvl-${Date.now()}`,
        timestamp: new Date().toISOString(),
        afterSessionNumber: prev.completedSessions.length,
        characterId: upgraded.id,
        characterName: upgraded.name,
        activityType: 'level_up',
        summary: `${upgraded.name} advanced to Level ${upgraded.level} (Max HP ${upgraded.maxHp}, AC ${upgraded.ac}).`,
      };
      return {
        ...prev,
        roster: prev.roster.map((c) => (c.id === pcId ? upgraded : c)),
        downtimeLog: [entry, ...(prev.downtimeLog ?? [])].slice(0, 40),
      };
    });
  };

  const handleBuyLodgeSupply = (offer: MerchantOffer, targetPcId: string) => {
    updateActiveCampaign((prev) => {
      const treasury = prev.treasuryGp ?? 24;
      const level=Math.max(1,...prev.roster.filter(p=>prev.activePartyIds.includes(p.id)).map(p=>p.level));
      const item=merchantStock(prev.id,nextMerchantSession(prev),level).find(i=>i.id===offer.id);
      if (!item || treasury < item.priceGp || !prev.activePartyIds.includes(targetPcId)) return prev;
      const targetPc = prev.roster.find((c) => c.id === targetPcId);
      if (!targetPc) return prev;

      const purchaseId=`lodge-${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const newConsumable: ConsumableItem | undefined = item.kind==='supply' ? {
        id: purchaseId,
        quantity: 1,
        usedThisSession: 0,
        ...item.supply.template,
      } : undefined;
      const entry: DowntimeActivityRecord = {
        id: `dt-buy-${Date.now()}`,
        timestamp: new Date().toISOString(),
        afterSessionNumber: prev.completedSessions.length,
        characterId: targetPc.id,
        characterName: targetPc.name,
        activityType: 'lodge_purchase',
        summary: `Requisitioned ${item.name} for ${targetPc.name}.`,
        goldDeltaGp: -item.priceGp,
      };

      return {
        ...prev,
        treasuryGp: Math.round((treasury - item.priceGp) * 100) / 100,
        vaultItems: item.kind==='equipment' ? [...(prev.vaultItems??[]),{...merchantEquipmentLoot(item,purchaseId,targetPcId),originSession:prev.completedSessions.length,isConsumable:false}] : prev.vaultItems,
        roster: prev.roster.map((c) =>
          c.id === targetPcId && newConsumable
            ? { ...c, consumables: [...(c.consumables ?? []), newConsumable] }
            : c
        ),
        downtimeLog: [entry, ...(prev.downtimeLog ?? [])].slice(0, 40),
      };
    });
  };

  const handleSellVaultItem = (itemId: string) => {
    updateActiveCampaign((prev) => {
      const item = (prev.vaultItems ?? []).find((v) => v.id === itemId && !v.sold);
      if (!item) return prev;
      const saleGp = vaultResaleGp(item);
      const entry: DowntimeActivityRecord = {
        id: `dt-sell-${Date.now()}`,
        timestamp: new Date().toISOString(),
        afterSessionNumber: prev.completedSessions.length,
        characterId: 'party',
        characterName: 'Party Vault',
        activityType: 'vault_sale',
        summary: `Sold ${item.name} from the Party Vault for ${formatGpAmount(saleGp)}.`,
        goldDeltaGp: saleGp,
      };
      return {
        ...prev,
        treasuryGp: Math.round(((prev.treasuryGp ?? 24) + saleGp) * 100) / 100,
        vaultItems: (prev.vaultItems ?? []).map((v) =>
          v.id === itemId ? { ...v, sold: true } : v
        ),
        downtimeLog: [entry, ...(prev.downtimeLog ?? [])].slice(0, 40),
      };
    });
  };

  const handleAssignVaultItem = (itemId: string, pcId: string) => {
    updateActiveCampaign((prev) => ({
      ...prev,
      vaultItems: (prev.vaultItems ?? []).map((v) =>
        v.id === itemId ? { ...v, assignedToPcId: pcId || undefined } : v
      ),
    }));
  };

  const handlePackVaultConsumable = (itemId: string, pcId: string) => {
    updateActiveCampaign((prev) => {
      const item = (prev.vaultItems ?? []).find((v) => v.id === itemId && !v.sold);
      if (!item) return prev;
      const targetPc = prev.roster.find(c=>c.id===pcId);
      if (!targetPc) return prev;
      const consumable=vaultConsumable(item);
      if (!consumable) return prev;

      return {
        ...prev,
        vaultItems: (prev.vaultItems ?? []).map((v) =>
          v.id === itemId ? { ...v, sold: true } : v
        ),
        roster: prev.roster.map((c) =>
          c.id === targetPc.id
            ? { ...c, consumables: [...(c.consumables ?? []), consumable] }
            : c
        ),
      };
    });
  };

  const handleTransferRune = (req: RuneTransferRequest): RuneTransferResult => {
    const result = executeFundamentalRuneTransfer(campaign, req);
    if (result.ok && result.updatedCampaign) {
      updateActiveCampaign(() => result.updatedCampaign!);
    }
    return result;
  };

  return (
    <InspectProvider>
      <div className="min-h-screen bg-[#11141B] text-[#F3F4F6] font-sans">
        <TopBar
          activeView={activeView}
          onNavigate={setActiveView}
          hasActiveSession={Boolean(activeSession)}
          activeSlotName={campaign.partyName}
          hideMobileBottomNav={activeView === 'session' || activeView === 'arena'}
          onOpenImport={() => {
            setOpenImportModal(true);
            setActiveView('roster');
          }}
        />

        <main>
          {storageWarning && <p role="alert" className="px-4 py-2 text-sm text-[#E26A66]">{storageWarning}</p>}
          {activeView === 'lodge' && (
            <section className="max-w-7xl mx-auto px-4 pt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={exportDevice} className="px-3 py-2 rounded bg-white/10 text-xs font-semibold">Back up all campaigns &amp; progress</button>
              <label className="px-3 py-2 rounded bg-white/10 text-xs cursor-pointer">Restore device backup<input className="hidden" type="file" accept=".json,application/json" onChange={importDevice} /></label>
              {backupNotice && <span role="status" className="text-xs text-[#E5B85C]">{backupNotice}</span>}
            </section>
          )}
          {activeView === 'lodge' && (
            <CampaignHub
              campaign={campaign}
              allCampaigns={store.campaigns}
              activeParty={activeParty}
              onSelectCampaignSlot={handleSelectCampaignSlot}
              onCreateCampaignSlot={handleCreateCampaignSlot}
              onRenameCampaignSlot={handleRenameCampaignSlot}
              onSetFreeArchetype={handleSetFreeArchetype}
              onDeleteCampaignSlot={handleDeleteCampaignSlot}
              onStartSession={handleStartSession}
              onContinueToNextSession={handleContinueToNextSession}
              onPrepareSessionTokens={handlePrepareSessionTokens}
              onImportNextSession={handleImportNextSession}
              onGoToRoster={() => setActiveView('roster')}
              onEarnIncome={handleEarnIncome}
              onRecordDowntimeProject={handleRecordDowntimeProject}
              onLevelUpCharacter={handleLevelUpCharacter}
              onBuyLodgeSupply={handleBuyLodgeSupply}
              onSellVaultItem={handleSellVaultItem}
              onAssignVaultItem={handleAssignVaultItem}
              onPackVaultConsumable={handlePackVaultConsumable}
              onTransferRune={handleTransferRune}
              onRestoreCampaignBackup={handleRestoreCampaignBackup}
              onSyncBlueprintsToLevel={handleSyncPartyBlueprintsToLevel}
            />
          )}

          {activeView === 'roster' && (
            <RosterManager
              key={campaign.id}
              roster={campaign.roster}
              activePartyIds={campaign.activePartyIds}
              campaignTitle={`${campaign.partyName || campaign.campaignTitle}`}
              targetPartyLevel={targetCampaignLevel}
              freeArchetype={Boolean(campaign.variantRules?.freeArchetype)}
              defaultShowImport={openImportModal}
              onCloseDefaultImport={() => setOpenImportModal(false)}
              onAddCharacter={handleAddCharacter}
              onCreateRestricted={handleCreateRestricted}
              onUpdateCharacter={handleUpdateCharacter}
              onDeleteCharacter={handleDeleteCharacter}
              onTogglePartyMember={handleTogglePartyMember}
              characterNotes={campaign.characterNotes ?? []}
              choiceLog={campaign.choiceLog ?? []}
            />
          )}

          {activeView === 'session' &&
            (activeSession ? (
              <SessionRunner
                key={`${campaign.id}:${activeSession.id}`}
                campaign={campaign}
                session={activeSession}
                party={activeParty}
                onUpdateExplorationActivity={handleUpdateExplorationActivity}
                onUpdateCharacter={handleUpdateCharacter}
                onCompleteSession={handleCompleteSession}
                onExitToLodge={() => setActiveView('lodge')}
              />
            ) : (
              <div className="max-w-xl mx-auto px-4 py-12 text-center space-y-3">
                <h2 className="font-display text-xl font-bold text-[#F3F4F6]">No Active Expedition</h2>
                <p className="text-sm text-[#9CA3AF]">
                  Select a campaign save slot from the Grand Lodge and launch a session with your 4-character party.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('lodge')}
                  className="px-4 py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] text-[#11141B] text-sm font-semibold cursor-pointer"
                >
                  Go to Grand Lodge
                </button>
              </div>
            ))}

          {activeView === 'arena' && <StandaloneArena party={activeParty} />}
        </main>
        <OfflineIndicator />
      </div>
    </InspectProvider>
  );
}
