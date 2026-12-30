import {withDmInterpretedChoices} from './lib/pf2eRulesCompendium';
import {freeArchetypeRule} from './lib/rules/core/campaignArchetypePolicy';
import {settleDowntimeAfflictions} from './lib/campaigns/campaignAfflictions';
import { dispatchApSubsystemAction } from './lib/campaigns/apFramework/compiler';
import { DmInterpretedChoiceContext } from './components/DmInterpretedChoiceContext';
import { getAdventurePathModule,campaignAllowsDmInterpreted } from './lib/campaigns/apFramework/registry';
import { linkAmmunitionStock } from './lib/ammunitionStock';
import {SeededRandom} from './lib/rules/core/transactionSupport';
import {dieRollerFromRandom} from './lib/rules/resolution/checks';
import {sellCampaignVaultItem} from './lib/campaigns/vaultSale';
import {buyFormula,chooseGrantedFormula} from './lib/campaigns/formulas';
import {sessionLaunchIssue,partyForSessionLaunch,advanceCustomSessionCharacter,syncCampaignBlueprintToLevel} from './lib/campaigns/sessionLaunch';
import {sessionCompletionIssue} from './lib/campaigns/sessionSettlement';
import {canParticipate} from './lib/campaigns/challengeChecks';
import {incomeAssuranceTotal} from './lib/campaigns/earnIncome';
import { rebaseSavedAssets } from './lib/assetPaths';
import {DowntimeProject,getDowntimeBudget,settleDowntimeActivity} from './lib/campaignDowntime';
import {planDowntimeProject} from './lib/campaigns/downtimeProjects';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {useCampaignPersistence} from './lib/campaigns/useCampaignPersistence';
import {campaignStorage,replaceCampaignStorage} from './lib/campaigns/indexedSaveStorage';
import {persistCampaignStore,SLOT_KEY} from './lib/campaigns/storageKeys';
import {restoreExpeditionRest} from './lib/campaigns/restCheckpoint';
import {clearSessionProgress} from './lib/campaigns/sessionProgress';
import {persistCampaignLevelDraft,commitCampaignLevelUp} from './lib/campaigns/campaignLevelUp';
import type {LevelAdvancementDraft} from './lib/campaigns/levelAdvancementDraft';
import { applyClassSpellRules } from './lib/spellcasting';
import { applyCharacterEdit } from './lib/editCharacter';
import {recordGeneralCreation,validCampaignGeneralAcquisitions} from './lib/rules/integration/campaignGeneralAcquisitions';
import type {ReviewedFeatAcquisition} from './lib/rules/integration/persistedFeatSources';
import type {CharacterBuilderDraft} from './lib/pf2eBuilderData';
import type {RestrictedSpellSelection} from './lib/rules/integration/reviewedRestrictedSpellAcquisition';
import {restrictedSpellFailureMessage} from './lib/rules/integration/restrictedSpellSelection';
import {createCombinedCampaignCharacter} from './lib/rules/integration/combinedCampaignAcquisitions';
import {replaceRestrictedSpellRosterMember,removeRestrictedSpellRosterMember,validateRestrictedSpellCampaign} from './lib/rules/integration/restrictedSpellJournal';
import {hasRestrictedSpellCandidate} from './lib/rules/integration/restrictedSpellAuthority';
import {
  AttributeKey,
  CampaignState,
  CharacterSheet,
  CompletedSessionRecord,
  DebriefScene,
  ExplorationActivity,
  SessionCompletionExtras,
  SessionModule,
} from './types/pf2e';
import { createCampaignState } from './data/campaigns/factory';
import { supportsGeneratedSessions } from './data/campaigns/definitions';
import { sanitizeAndMigrateSlot, clearCampaignScopedSessionStorage } from './lib/campaigns/campaignStore';
import type { MerchantOffer } from './lib/merchantStock';
import { buyCampaignMerchantItem, claimCampaignVaultItem } from './lib/campaignMerchantTransactions';
import {deliverVaultItems,poolPartyGold,spendFromTreasury,storeInVault,tradeAtLodge} from './lib/campaigns/itemDelivery';
import type {PartyStores} from './components/RosterInventoryExtras';
import {
  EarnIncomeResult,
  formatGpAmount,
  migrateCampaignState,
  runEarnIncomeCheck,
  incomeSkillData,
  type IncomeSkill,
  settleCompletedSession,
} from './lib/campaignEngine';
import { prepareSessionAndPartyTokens } from './lib/sessionPrep';
import type {RuneTransferResult} from './lib/runeTransfer';
import {executeAnyRuneTransfer,type AnyRuneTransferRequest} from './lib/vaultCarriers';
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

// Only the live-DM build contains this screen; every other build stays offline.
const LiveDmHome = import.meta.env.VITE_LIVE_DM ? lazy(() => import('./components/LiveDmHome').then((m) => ({ default: m.LiveDmHome }))) : null;

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(import.meta.env.VITE_LIVE_DM ? 'tavern' : 'lodge');
  // A page opens at its top, not wherever the last one was scrolled to.
  useEffect(() => { window.scrollTo(0, 0); }, [activeView]);
  const settlementBusy=useRef(false);
  const [settling,setSettling]=useState(false);
  const [expeditionRevision,setExpeditionRevision]=useState(0);
  const [openImportModal, setOpenImportModal] = useState(false);
  const {store,setStore,storageWarning,backupNotice,exportDevice,importDevice}=useCampaignPersistence(()=>setActiveView('lodge'));
  const campaign=store.campaigns.find(c=>c.id===store.activeCampaignId)??store.campaigns[0];
  const activeFreeArchetypeRule=useMemo(()=>freeArchetypeRule(campaign.variantRules),[campaign.variantRules]);

  const updateActiveCampaign = (updater: (prev: CampaignState) => CampaignState) => {
    if(settlementBusy.current)return;
    const targetId=campaign.id;
    setStore((prevStore) => {
      if(prevStore.activeCampaignId!==targetId)return prevStore;
      return {
        ...prevStore,
        campaigns: prevStore.campaigns.map((slot) => {
          if (slot.id !== targetId) return slot;
          // What is assigned to a hero goes to them, and coin to the party's purse, at once.
          const next = poolPartyGold(deliverVaultItems(updater(slot)));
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

  const [liveDirect, setLiveDirect] = useState(false);
  const updateRef = useRef(updateActiveCampaign);
  updateRef.current = updateActiveCampaign;
  const updateLive = useCallback((change: (c: CampaignState) => CampaignState) => updateRef.current(change), []);
  const activeParty = campaign.roster.filter((c) => campaign.activePartyIds.includes(c.id));
  const activeSession = campaign.sessions.find((s) => s.id === campaign.activeSessionId) ?? null;
  const latestSession = activeSession ?? findNextRoadmapSessionInfo(campaign)?.existingSession ?? campaign.sessions[campaign.sessions.length - 1] ?? null;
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

  const openingLevelRangeFor = (target: CampaignState): { min: number; max: number } | null => {
    const earliest = target.sessions.reduce<SessionModule | undefined>(
      (best, session) => (!best || session.sessionNumber < best.sessionNumber ? session : best),
      undefined,
    );
    if (earliest?.levelRange) {
      return earliest.levelRange.min === 1 ? earliest.levelRange : null;
    }
    const startLevel = getAdventurePathModule(target.campaignDefinitionId)?.startingLevel;
    return startLevel === 1 ? { min: 1, max: 1 } : null;
  };

  const formatLevelRangeLabel = (range: { min: number; max: number }): string =>
    range.min === range.max ? `level ${range.min}` : `levels ${range.min}–${range.max}`;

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
      const openingRange = openingLevelRangeFor(fresh);
      if (openingRange && campaign.roster.some((pc) => pc.level < openingRange.min || pc.level > openingRange.max)) {
        const levelLabel = formatLevelRangeLabel(openingRange);
        window.alert(`A fresh ${fresh.campaignTitle} playthrough requires ${levelLabel} characters. Choose new iconics or import ${levelLabel} builds instead.`);
        return;
      }
      // Clone only eligible builds; reset their campaign history.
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
      // Copied characters keep their own campaign's record of the kits they were given.
      ...(options.mode === 'clone_roster' ? { skillKitsAdded: campaign.skillKitsAdded } : {}),
      variantRules: {
        ...(fresh.variantRules ?? {}),
        freeArchetype: fresh.variantRules?.freeArchetype || Boolean(options.freeArchetype),
      },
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

  const handleSetAmmunitionTracking = (campaignId: string, enabled: boolean) => {
    setStore((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((slot) =>
        slot.id === campaignId
          ? { ...slot, variantRules: { ...(slot.variantRules ?? {}), ammunitionTracking: enabled }, roster: enabled ? slot.roster.map(linkAmmunitionStock) : slot.roster }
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


  // Stage outside the React state updater so a retried updater cannot create a
  // second owner. Commit both journals and roster together.
  const handleCreateRestricted = (draft:CharacterBuilderDraft,pick:RestrictedSpellSelection):
    {ok:true;id:string}|{ok:false;reason:string} => {
    if(campaign.activeSessionId)return {ok:false,reason:'Finish the active expedition before creating characters.'};
    const openingRange = !campaign.completedSessions.length ? openingLevelRangeFor(campaign) : null;
    if (openingRange && (draft.level < openingRange.min || draft.level > openingRange.max)) {
      return { ok: false, reason: `New ${campaign.campaignTitle} recruits must begin at ${formatLevelRangeLabel(openingRange)}.` };
    }
    // A deity with its Divine Font, or an arcane school, is an ordinary class choice.
    // Every offered option is checked against the pinned catalog, so the player's
    // own pick is the acquisition and needs no GM approval.
    const staged=withDmInterpretedChoices(campaignAllowsDmInterpreted(campaign.campaignDefinitionId),()=>createCombinedCampaignCharacter(campaign,draft,pick,request=>request));
    if(!staged.ok)return {ok:false,reason:restrictedSpellFailureMessage(draft,pick,staged.reason)};
    const id=staged.character.id;
    setStore(prev=>{
      if(prev.activeCampaignId!==campaign.id||prev.campaigns.find(c=>c.id===campaign.id)!==campaign)return prev;
      const next={...staged.state,lastPlayedAt:new Date().toISOString(),
        activePartyIds:!campaign.activeSessionId&&campaign.activePartyIds.length<4?[...campaign.activePartyIds,id]:campaign.activePartyIds};
      return {...prev,campaigns:prev.campaigns.map(c=>c.id===campaign.id?next:c)};
    });
    return {ok:true,id};
  };

  const handleAddCharacter = (char: CharacterSheet, approvals:readonly ReviewedFeatAcquisition[] = []) => {
    if(campaign.activeSessionId)return;
    const openingRange = !campaign.completedSessions.length ? openingLevelRangeFor(campaign) : null;
    if (openingRange && (char.level < openingRange.min || char.level > openingRange.max)) {
      window.alert(`New ${campaign.campaignTitle} recruits must begin at ${formatLevelRangeLabel(openingRange)}. For Pathbuilder imports, select the campaign level.`);
      return;
    }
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
          !prev.activeSessionId&&prev.activePartyIds.length < 4
            ? [...prev.activePartyIds, persistedChar.id]
            : prev.activePartyIds,
      };
    });
  };

  const handleSyncPartyBlueprintsToLevel = (targetLevel: number) => {
    if(campaign.activeSessionId)return;
    updateActiveCampaign(prev=>prev.activeSessionId?prev:{
      ...prev,
      roster:prev.roster.map(c=>prev.activePartyIds.includes(c.id)?syncCampaignBlueprintToLevel(prev,c,targetLevel):c),
    });
  };

  const handleUpdateCharacter = (updated: CharacterSheet) => {
    if(campaign.activeSessionId&&activeView!=='session'&&campaign.activePartyIds.includes(updated.id)){window.alert('Finish the active expedition before editing its characters.');return;}
    const normalized=applyClassSpellRules(updated);
    const checked=replaceRestrictedSpellRosterMember(campaign,normalized);
    if(!checked.ok){window.alert('Character update rejected: '+checked.reason);return;}
    updateActiveCampaign(prev=>{
      const result=replaceRestrictedSpellRosterMember(prev,normalized);
      return result.ok?result.state:prev;
    });
  };

  const handleEditCharacter = (id: string, draft: CharacterBuilderDraft, pick: RestrictedSpellSelection | undefined, keepArt: boolean): string | undefined => {
    if(campaign.activeSessionId&&campaign.activePartyIds.includes(id))return 'Finish the active expedition before editing its characters.';
    const checked=withDmInterpretedChoices(campaignAllowsDmInterpreted(campaign.campaignDefinitionId),()=>applyCharacterEdit(campaign,id,draft,pick,keepArt));
    if(!checked.ok)return checked.reason;
    updateActiveCampaign(prev=>{
      const result=withDmInterpretedChoices(campaignAllowsDmInterpreted(prev.campaignDefinitionId),()=>applyCharacterEdit(prev,id,draft,pick,keepArt));
      return result.ok?result.state:prev;
    });
  };

  const handleDeleteCharacter = (id: string) => {
    if(campaign.activeSessionId&&campaign.activePartyIds.includes(id))return;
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
    if(campaign.activeSessionId)return;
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
    if(settlementBusy.current)return;
    const apModule = getAdventurePathModule(campaign.campaignDefinitionId);
    const targetSession =
      campaign.sessions.find((s) => s.id === sessionId) ??
      apModule?.sessions?.find((s) => s.id === sessionId);
    if(!targetSession)return;
    if(campaign.activeSessionId===sessionId){setActiveView('session');return;}
    if(campaign.activeSessionId){window.alert('Resume the active expedition first.');return;}
    if (targetSession) {
      const targetLevel = targetSession.levelRange.min;
      const syncedParty = partyForSessionLaunch(campaign,activeParty,(pc) => {
        if(pc.pathbuilderBlueprint?.autoSyncLevel)return syncCampaignBlueprintToLevel(campaign,pc,targetLevel);
        return pc;
      }).map((pc) => campaign.variantRules?.ammunitionTracking ? linkAmmunitionStock(pc) : pc);
      const issue=sessionLaunchIssue(campaign,targetSession,syncedParty);
      if(issue){window.alert(issue);return;}
      const result = prepareSessionAndPartyTokens(syncedParty, targetSession);
      const updatedById = new Map(result.updatedParty.map((pc) => [pc.id, pc]));
      updateActiveCampaign((prev) => {
        const exists = prev.sessions.some((s) => s.id === sessionId);
        const nextSessions = exists
          ? prev.sessions.map((s) => (s.id === sessionId ? result.preparedSession : s))
          : [...prev.sessions, result.preparedSession];
        return {
          ...prev,
          roster: prev.roster.map((c) => updatedById.get(c.id) ?? c),
          sessions: nextSessions,
          activeSessionId: sessionId,
        };
      });
    }
    setActiveView('session');
  };

  const handleImportNextSession = (newSession: SessionModule) => {
    if(campaign.activeSessionId||settlementBusy.current)return;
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
    if(prev.activeSessionId)return prev;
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

    const leveledParty = partyForSessionLaunch(prev,prevActiveParty,(pc) => {
      if(pc.pathbuilderBlueprint&&targetLevel<=pc.pathbuilderBlueprint.sourceLevel)return syncCampaignBlueprintToLevel(prev,pc,targetLevel);
      if (autoAdvanceLevel && pc.level < targetLevel) {
        return advanceCustomSessionCharacter(prev,pc,targetLevel);
      }
      return pc;
    });

    if(sessionLaunchIssue(prev,targetSession,leveledParty))return prev;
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
    if(!nextInfo||settlementBusy.current)return;
    if(campaign.activeSessionId){window.alert('Resume the active expedition first.');return;}
    const prepared=prepareAndLaunchSessionOnState(campaign,nextInfo.sessionNumber,true);
    if(!prepared.activeSessionId){window.alert('This chapter is not available yet. Complete preceding chapters and any required level-up choices.');return;}
    updateActiveCampaign(prev=>prev===campaign?prepared:prepareAndLaunchSessionOnState(prev,nextInfo.sessionNumber,true));
    setActiveView('session');
  };

  const handleRestoreRest=()=>restoreExpeditionRest({store,campaign,session:activeSession,busy:settlementBusy,setSettling,onRestored:next=>{setStore(next);setExpeditionRevision(n=>n+1);}});

  const handleCompleteSession = async (
    record: CompletedSessionRecord,
    newFlags: string[],
    noticedSeedIds: string[],
    reputationGain: { faction: DebriefScene['factionAffected']; amount: number },
    survivingHp: Record<string, number>,
    extras?: SessionCompletionExtras,
    options?: { continueToNextSession?: boolean }
  ) => {
    if(settlementBusy.current)return;
    const completionIssue=sessionCompletionIssue(campaign,record);
    if(completionIssue){window.alert(completionIssue);return;}
    settlementBusy.current=true;setSettling(true);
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
        if(draft.getItem(SLOT_KEY)!==JSON.stringify(store))throw Error('Campaign changed during settlement; retry from the checkpoint');
        persistCampaignStore(nextStore,draft);
        clearSessionProgress(campaign.id,record.sessionId,draft,true);
      });
      setStore(nextStore);
      setActiveView(nextInfo && finalized.activeSessionId ? 'session' : 'lodge');
    } catch(error){
      window.alert('Session settlement was not completed. Your checkpoint is retained. '+String(error));
    } finally {settlementBusy.current=false;setSettling(false);}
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
    if (afterSessionNumber === 0 || !Number.isInteger(days) || days < 1 || days > availableDays || !incomeSkillData(pc,skill)?.eligible) return null;

    const result = runEarnIncomeCheck(pc,skill,taskLevel,days,afterSessionNumber,useAssurance);
    const diseaseSeed=Math.floor(Math.random()*0x100000000);
    updateActiveCampaign(prev=>settleDowntimeAfflictions(prev,settleDowntimeActivity(prev,result.record,used),dieRollerFromRandom(new SeededRandom(diseaseSeed))));
    return result;
  };

  const handleRecordDowntimeProject=(pcId:string,kind:DowntimeProject,days:number,description:string):boolean=>{
    const settle=planDowntimeProject(campaign,pcId,kind,days,description,sides=>1+Math.floor(Math.random()*sides),new Date().toISOString());
    if(!settle)return false;
    const diseaseSeed=Math.floor(Math.random()*0x100000000);
    updateActiveCampaign(prev=>settleDowntimeAfflictions(prev,settle(prev),dieRollerFromRandom(new SeededRandom(diseaseSeed))));
    return true;
  };

  const handleSaveLevelDraft=(pcId:string,draft?:LevelAdvancementDraft)=>updateActiveCampaign(prev=>persistCampaignLevelDraft(prev,pcId,draft));
  const handleLevelUpCharacter=(pcId:string,boosts?:readonly AttributeKey[],draft?:LevelAdvancementDraft)=>
    updateActiveCampaign(prev=>commitCampaignLevelUp(prev,pcId,boosts,draft,new Date().toISOString()));

  const handleBuyLodgeSupply = (offer:MerchantOffer,targetPcId:string) => {
    if(campaign.activeSessionId)return;
    const id='lodge-'+offer.id+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8), timestamp=new Date().toISOString();
    updateActiveCampaign(prev=>{const result=buyCampaignMerchantItem(prev,offer.id,targetPcId,id,timestamp);return result.ok?result.campaign:prev;});
  };

  const handleSellVaultItem = (itemId: string) => {
    if(campaign.activeSessionId)return;
    updateActiveCampaign(prev=>sellCampaignVaultItem(prev,itemId));
  };

  const handleAssignVaultItem = (itemId: string, pcId: string) => {
    if(campaign.activeSessionId)return;
    updateActiveCampaign(prev=>{const result=claimCampaignVaultItem(prev,itemId,pcId);return result.ok?result.campaign:prev;});
  };

  /** Trading, the vault and the shared purse for one hero in the Roster. */
  const storesFor=(pcId:string):PartyStores=>{
    const away=!!campaign.activeSessionId;
    return {
      goldGp:campaign.treasuryGp??0,
      others:campaign.roster.filter(p=>p.id!==pcId&&campaign.activePartyIds.includes(p.id)),
      spend:buy=>{
        if(away)return 'The party’s gold is with the expedition. Finish it first.';
        if(!spendFromTreasury(campaign,pcId,buy))return 'The party cannot buy this now.';
        updateActiveCampaign(prev=>spendFromTreasury(prev,pcId,buy)??prev);
      },
      correctGold:gp=>{if(!away)updateActiveCampaign(prev=>({...prev,treasuryGp:gp}));},
      give:(itemId,toId,quantity)=>{
        const trade=tradeAtLodge(campaign,pcId,toId,itemId,quantity);
        if(!trade.ok)return {ok:false,text:trade.reason};
        updateActiveCampaign(prev=>{const next=tradeAtLodge(prev,pcId,toId,itemId,quantity);return next.ok?next.campaign:prev;});
        return {ok:true,text:trade.note+'.'};
      },
      ...(away?{}:{store:(itemId:string)=>{
        const id='stored-'+crypto.randomUUID(),stored=storeInVault(campaign,pcId,itemId,id);
        if(!stored.ok)return {ok:false,text:stored.reason};
        updateActiveCampaign(prev=>{const next=storeInVault(prev,pcId,itemId,id);return next.ok?next.campaign:prev;});
        return {ok:true,text:stored.note+'.'};
      }}),
    };
  };

  const handleLearnFormula=(pcId:string,sourceId:string,grantKey?:string)=>{
    const level=(c:CampaignState)=>Math.max(1,...c.roster.filter(p=>c.activePartyIds.includes(p.id)).map(p=>p.level)),at=new Date().toISOString();
    const run=(c:CampaignState)=>grantKey?chooseGrantedFormula(c,pcId,grantKey,sourceId):buyFormula(c,pcId,sourceId,level(c),at);
    const result=run(campaign);
    if(!result.ok)return result.reason;
    updateActiveCampaign(prev=>{const next=run(prev);return next.ok?next.campaign:prev;});
  };
  const handleTransferRune = (req: AnyRuneTransferRequest): RuneTransferResult => {
    if(campaign.activeSessionId)return {ok:false,error:'Finish the active expedition before transferring runes.'};
    const result = executeAnyRuneTransfer(campaign, req);
    if (result.ok && result.updatedCampaign) {
      updateActiveCampaign(() => result.updatedCampaign!);
    }
    return result;
  };

  const handleDispatchApAction = (
    subsystemId: string,
    action: { readonly type: string; readonly [key: string]: unknown },
  ): { readonly ok: boolean; readonly message: string } => {
    const mod = getAdventurePathModule(campaign.campaignDefinitionId);
    if (!mod) {
      return { ok: false, message: 'No registered Adventure Path module for this campaign.' };
    }
    const dispatched = dispatchApSubsystemAction(mod, campaign, subsystemId, action);
    if (!dispatched.ok) {
      return { ok: false, message: dispatched.reason ?? 'Action rejected.' };
    }
    updateActiveCampaign((prev) => {
      const next = dispatchApSubsystemAction(mod, prev, subsystemId, action);
      return next.ok ? next.campaign : prev;
    });
    return {
      ok: true,
      message: dispatched.result?.logEntry ?? 'Updated Adventure Path state.',
    };
  };

  return (
    <InspectProvider>
      <div className="min-h-screen overflow-x-clip bg-[#11141B] text-[#F3F4F6] font-sans">
        <TopBar
          activeView={activeView}
          onNavigate={view=>{if(!settlementBusy.current)setActiveView(view);}}
          hasActiveSession={Boolean(activeSession)}
          activeSlotName={campaign.partyName}
          hideMobileBottomNav={(activeView === 'session' && Boolean(activeSession)) || activeView === 'arena' || activeView === 'tavern'}
          onOpenImport={() => {
            if(settlementBusy.current)return;
            setOpenImportModal(true);
            setActiveView('roster');
          }}
        />

        <main inert={settling}>
          {storageWarning && <p role="alert" className="px-4 py-2 text-sm text-[#E26A66]">{storageWarning}</p>}
          {activeView === 'lodge' && (
            <CampaignHub
              backup={{notice:backupNotice,onExport:exportDevice,onImport:importDevice}}
              campaign={campaign}
              allCampaigns={store.campaigns}
              activeParty={activeParty}
              onSelectCampaignSlot={handleSelectCampaignSlot}
              onCreateCampaignSlot={handleCreateCampaignSlot}
              onRenameCampaignSlot={handleRenameCampaignSlot}
              onSetFreeArchetype={handleSetFreeArchetype}
              onSetAmmunitionTracking={handleSetAmmunitionTracking}
              onDeleteCampaignSlot={handleDeleteCampaignSlot}
              onStartSession={handleStartSession}
              onContinueToNextSession={handleContinueToNextSession}
              onPrepareSessionTokens={handlePrepareSessionTokens}
              onImportNextSession={handleImportNextSession}
              onGoToRoster={() => setActiveView('roster')}
              onEarnIncome={handleEarnIncome}
              onRecordDowntimeProject={handleRecordDowntimeProject}
              onLevelUpCharacter={handleLevelUpCharacter}
              onSaveLevelDraft={handleSaveLevelDraft}
              onBuyLodgeSupply={handleBuyLodgeSupply}
              onSellVaultItem={handleSellVaultItem}
              onAssignVaultItem={handleAssignVaultItem}
              onTransferRune={handleTransferRune}
              onLearnFormula={handleLearnFormula}
              onRestoreCampaignBackup={handleRestoreCampaignBackup}
              onSyncBlueprintsToLevel={handleSyncPartyBlueprintsToLevel}
              onDispatchApAction={handleDispatchApAction}
              onOpenImport={() => {
                if (settlementBusy.current) return;
                setOpenImportModal(true);
                setActiveView('roster');
              }}
              onOpenLiveDm={() => {
                setLiveDirect(true);
                setActiveView('tavern');
              }}
              onOpenArena={() => {
                if (!settlementBusy.current) setActiveView('arena');
              }}
            />
          )}

          {activeView === 'roster' && (
            <DmInterpretedChoiceContext.Provider value={campaignAllowsDmInterpreted(campaign.campaignDefinitionId)}>
            <RosterManager
              key={campaign.id}
              roster={campaign.roster}
              activePartyIds={campaign.activePartyIds}
              campaignTitle={`${campaign.partyName || campaign.campaignTitle}`}
              targetPartyLevel={targetCampaignLevel}
              freeArchetype={activeFreeArchetypeRule}
              defaultShowImport={openImportModal}
              onCloseDefaultImport={() => setOpenImportModal(false)}
              onAddCharacter={handleAddCharacter}
              onCreateRestricted={handleCreateRestricted}
              onUpdateCharacter={handleUpdateCharacter}
              storesFor={storesFor}
              onDeleteCharacter={handleDeleteCharacter}
              onEditCharacter={handleEditCharacter}
              expeditionActive={!!campaign.activeSessionId}
              onTogglePartyMember={handleTogglePartyMember}
              characterNotes={campaign.characterNotes ?? []}
              choiceLog={campaign.choiceLog ?? []}
            />
            </DmInterpretedChoiceContext.Provider>
          )}

          {activeView === 'session' &&
            (activeSession ? (
              <SessionRunner
                key={`${campaign.id}:${activeSession.id}:${expeditionRevision}`}
                campaign={campaign}
                session={activeSession}
                party={activeParty}
                onUpdateExplorationActivity={handleUpdateExplorationActivity}
                onUpdateCharacter={handleUpdateCharacter}
                onUpdateCampaign={updateActiveCampaign}
                settling={settling} onCompleteSession={handleCompleteSession}
                onExitToLodge={() => setActiveView('lodge')} onRestoreRest={handleRestoreRest}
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

          {LiveDmHome && activeView === 'tavern' && <Suspense fallback={null}><LiveDmHome key={campaign.id} campaign={campaign} party={activeParty} direct={liveDirect} onUpdate={updateLive} onLevelUp={() => setActiveView('lodge')} onExit={() => setActiveView('lodge')} /></Suspense>}
          {activeView === 'arena' && <StandaloneArena party={activeParty} onExit={() => setActiveView('lodge')} />}
        </main>
        {settling&&<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/60"><p className="rounded-lg bg-[#1F2636] p-4">Committing expedition results…</p></div>}
        <OfflineIndicator />
      </div>
    </InspectProvider>
  );
}
