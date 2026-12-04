import { DOWNTIME_PROJECTS, DowntimeProject, getDowntimeBudget } from './lib/campaignDowntime';
import React, { useEffect, useState } from 'react';
import { buildDeviceBackup, parseDeviceBackup, restoreDeviceBackup } from './lib/deviceBackup';
import { rebaseSavedAssets } from './lib/assetPaths';
import { downloadTextFile } from './lib/handoffPacket';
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
import { createInitialCampaignState, INITIAL_SESSION_ONE } from './data/initialCampaign';
import { INITIAL_SESSION_TWO } from './data/sessionTwo';
import { INITIAL_SESSION_THREE } from './data/sessionThree';
import { INITIAL_SESSION_FOUR } from './data/sessionFour';
import { INITIAL_SESSION_FIVE } from './data/sessionFive';
import { INITIAL_SESSION_SIX } from './data/sessionSix';
import { matchLootToConsumable } from './data/outfitterCatalog';
import { merchantStock, nextMerchantSession, merchantEquipmentLoot, type MerchantOffer } from './lib/merchantStock';
import {
  applyPf2eLevelUp,
  EarnIncomeResult,
  formatGpAmount,
  migrateCampaignState,
  runEarnIncomeCheck,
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
import { isLegacyCodeArtUrl, resolveGeneratedTokenUrl, resolveRequestedTokenAsset } from './data/tokenAssets';
import { sliceCharacterFromBlueprint } from './lib/pathbuilderParser';

const LEGACY_STORAGE_KEY = 'wayfinder_chronicle_pf2e_v2';
const SLOTS_STORAGE_KEY = 'wayfinder_chronicle_slots_v1';
const SESSION_PROGRESS_PREFIX = 'wayfinder_session_progress_v1:';

interface CampaignSlotStore {
  activeCampaignId: string;
  campaigns: CampaignState[];
}

function deriveDefaultPartyName(campaign: CampaignState, index: number): string {
  if (campaign.partyName?.trim()) return campaign.partyName.trim();
  const active = campaign.roster.filter((c) => campaign.activePartyIds.includes(c.id));
  const names = active.map((c) => c.name.split(' ')[0]);
  if (
    names.length === 4 &&
    names.includes('Valeros') &&
    names.includes('Kyra') &&
    names.includes('Merisiel') &&
    names.includes('Ezren')
  ) {
    return index === 0 ? 'Pathfinder Iconics' : `Pathfinder Iconics #${index + 1}`;
  }
  return names.length > 0 ? `${names[0]}’s Squad` : `Campaign Slot ${index + 1}`;
}

function sanitizeAndMigrateSlot(parsed: CampaignState, index: number, preserveSessions = false): CampaignState {
  parsed = rebaseSavedAssets(parsed);
  const freshDefaults = createInitialCampaignState();

  const sanitizedRoster = parsed.roster.map((pc) => {
    const def = freshDefaults.roster.find((d) => d.id === pc.id);
    const cleanUrl = isLegacyCodeArtUrl(pc.portraitUrl) ? undefined : pc.portraitUrl;
    const nextPortrait =
      resolveRequestedTokenAsset(pc.tokenArtRequest?.id) ||
      cleanUrl ||
      def?.portraitUrl ||
      resolveGeneratedTokenUrl({ id: pc.id, name: pc.name, className: pc.className });
    const nextCompanions = pc.companions?.map((c) => ({
      ...c,
      portraitUrl: resolveRequestedTokenAsset(c.tokenArtRequest?.id) || (isLegacyCodeArtUrl(c.portraitUrl) ? undefined : c.portraitUrl),
    }));
    return {
      ...pc,
      portraitUrl: nextPortrait,
      companions: nextCompanions,
    };
  });

  const mergedNpcs: CampaignState['knownNpcs'] = [...(parsed.knownNpcs ?? [])].map((existing) => {
    const def = freshDefaults.knownNpcs.find((n) => n.id === existing.id);
    const cleanUrl = isLegacyCodeArtUrl(existing.portraitUrl) ? undefined : existing.portraitUrl;
    return {
      ...existing,
      portraitUrl: cleanUrl || def?.portraitUrl,
    };
  });
  for (const npc of freshDefaults.knownNpcs) {
    if (!mergedNpcs.some((existing) => existing.id === npc.id)) {
      mergedNpcs.push(npc);
    }
  }

  const hasResumableProgress = (sess: CampaignState['sessions'][number] | undefined): boolean => {
    if (preserveSessions) return true;
    if (!sess) return false;
    try {
      const raw =
        localStorage.getItem(`${SESSION_PROGRESS_PREFIX}${parsed.id}:${sess.id}`) ??
        (parsed.id === 'camp-starstone-echoes' ? localStorage.getItem(`${SESSION_PROGRESS_PREFIX}${sess.id}`) : null);
      const progress = raw ? JSON.parse(raw) : null;
      return !!progress && (progress.schemaVersion ?? 0) === (sess.schemaVersion ?? 0) && Boolean(sess.nodes[progress.currentNodeId]);
    } catch {
      return false;
    }
  };

  const s1 = parsed.sessions.find((s) => s.sessionNumber === 1 && s.authoredBy === 'builtin');
  const s1Resumable = hasResumableProgress(s1);
  let upgradedSessions =
    !s1Resumable && s1 && (s1.schemaVersion ?? 0) < (INITIAL_SESSION_ONE.schemaVersion ?? 10)
      ? parsed.sessions.map((s) => (s.id === s1.id ? INITIAL_SESSION_ONE : s))
      : [...parsed.sessions];

  let activeSessionId =
    !s1Resumable && s1 && parsed.activeSessionId === s1.id ? INITIAL_SESSION_ONE.id : parsed.activeSessionId;

  // Automatically bundle or upgrade built-in Sessions 2–6 for existing saved campaigns
  // (never overwrites a custom imported session or a resumable mid-session run).
  for (const builtinSession of [
    INITIAL_SESSION_TWO,
    INITIAL_SESSION_THREE,
    INITIAL_SESSION_FOUR,
    INITIAL_SESSION_FIVE,
    INITIAL_SESSION_SIX,
  ]) {
    const existing = upgradedSessions.find((s) => s.sessionNumber === builtinSession.sessionNumber);
    if (!existing) {
      upgradedSessions = [...upgradedSessions, builtinSession];
    } else if (existing.authoredBy === 'builtin') {
      const isResumable = hasResumableProgress(existing);
      if (!isResumable && (existing.schemaVersion ?? 0) < (builtinSession.schemaVersion ?? 1)) {
        upgradedSessions = upgradedSessions.map((s) => (s.id === existing.id ? builtinSession : s));
        if (activeSessionId === existing.id) activeSessionId = builtinSession.id;
      }
    }
  }

  const migrated = migrateCampaignState({
    ...parsed,
    partyName: deriveDefaultPartyName(parsed, index),
    lastPlayedAt: parsed.lastPlayedAt || new Date().toISOString(),
    roster: sanitizedRoster,
    arcTitle: parsed.arcTitle || freshDefaults.arcTitle,
    overarchingPlot: parsed.overarchingPlot || freshDefaults.overarchingPlot,
    knownNpcs: mergedNpcs,
    sessions: upgradedSessions,
    activeSessionId,
  });
  return {...migrated,reviewedGeneralAcquisitions:validCampaignGeneralAcquisitions(migrated)};
}

function loadCampaignStore(): CampaignSlotStore {
  // 1. Load multi-slot store if available
  try {
    const rawSlots = localStorage.getItem(SLOTS_STORAGE_KEY);
    if (rawSlots) {
      const parsed = JSON.parse(rawSlots) as CampaignSlotStore;
      if (parsed && Array.isArray(parsed.campaigns) && parsed.campaigns.length > 0) {
        const migrated = parsed.campaigns
          .filter((c) => c && Array.isArray(c.roster) && Array.isArray(c.sessions))
          .map((c, idx) => sanitizeAndMigrateSlot(c, idx));
        if (migrated.length > 0) {
          const activeExists = migrated.some((c) => c.id === parsed.activeCampaignId);
          return {
            activeCampaignId: activeExists ? parsed.activeCampaignId : migrated[0].id,
            campaigns: migrated,
          };
        }
      }
    }
  } catch {
    // fall through to legacy migration
  }

  // 2. Losslessly migrate single-campaign legacy save into Save Slot #1
  try {
    const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as CampaignState;
      if (parsed && Array.isArray(parsed.roster) && parsed.roster.length >= 4 && Array.isArray(parsed.sessions)) {
        const slotOne = sanitizeAndMigrateSlot(parsed, 0);
        return {
          activeCampaignId: slotOne.id,
          campaigns: [slotOne],
        };
      }
    }
  } catch {
    // fallback to clean initial campaign
  }

  const fresh = createInitialCampaignState();
  const initial: CampaignState = {
    ...fresh,
    roster: fresh.roster.map(applyClassSpellRules),
    partyName: 'Pathfinder Iconics',
    lastPlayedAt: new Date().toISOString(),
  };
  return {
    activeCampaignId: initial.id,
    campaigns: [initial],
  };
}

function clearCampaignScopedSessionStorage(campaignId: string) {
  try {
    const prefix = `${SESSION_PROGRESS_PREFIX}${campaignId}:`;
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) toRemove.push(k);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const {dmMode}=useDmMode();
  const [store, setStore] = useState<CampaignSlotStore>(loadCampaignStore);
  const [activeView, setActiveView] = useState<AppView>('lodge');
  const [openImportModal, setOpenImportModal] = useState(false);
  const [backupNotice, setBackupNotice] = useState('');
  const [storageWarning, setStorageWarning] = useState('');

  const campaign =
    store.campaigns.find((c) => c.id === store.activeCampaignId) ?? store.campaigns[0];

  useEffect(() => {
    try {
      localStorage.setItem(SLOTS_STORAGE_KEY, JSON.stringify(store));
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      setStorageWarning('');
    } catch {
      setStorageWarning('Browser storage is full or unavailable. Export a device backup immediately to avoid losing changes.');
    }
  }, [store, campaign]);

  const exportDevice = () => {
    try { downloadTextFile('wayfinder-device-backup.json', buildDeviceBackup(store), 'application/json'); setBackupNotice('Complete device backup downloaded.'); }
    catch (error) { setBackupNotice(error instanceof Error ? error.message : 'Backup failed.'); }
  };
  const importDevice = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    try {
      const backup = parseDeviceBackup(await file.text());
      if (!window.confirm(`Restore ${backup.store.campaigns.length} campaigns and their saved expedition progress? This replaces all current slots. Export a backup first if needed.`)) return;
      const migrated = { ...backup.store, campaigns: backup.store.campaigns.map((c,i)=>sanitizeAndMigrateSlot(c,i,true)) };
      restoreDeviceBackup({ ...backup, store: migrated, progress: rebaseSavedAssets(backup.progress) });
      setStore(migrated); setActiveView('lodge'); setBackupNotice('Device backup restored.');
    } catch (error) { setBackupNotice(error instanceof Error ? error.message : 'Restore failed.'); }
  };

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

  // ---------- Multi-Slot Campaign Management ----------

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
    const fresh = createInitialCampaignState();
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
    clearCampaignScopedSessionStorage(campaignId);
    setStore((prev) => {
      const remaining = prev.campaigns.filter((c) => c.id !== campaignId);
      if (remaining.length === 0) {
        const base = createInitialCampaignState();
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
    // Legacy single-slot backups have no expedition progress: import as a copy,
    // never overwrite a current slot or inherit its unrelated progress.
    const copy = store.campaigns.some(c=>c.id===restored.id) ? {...restored,id:crypto.randomUUID(),partyName:(restored.partyName || restored.campaignTitle)+' (restored)'} : restored;
    const migrated = sanitizeAndMigrateSlot(copy, store.campaigns.length);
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

  // ---------- Roster & Party Handlers ----------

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

  // ---------- Session Launch, Import & Settlement ----------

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
      const chapter = findRoadmapChapterByNumber(prev, targetSessionNumber);
      if (!chapter) return prev;
      targetSession = buildRoadmapSessionModule(chapter, prev);
      addedNewSession = true;
    }

    const targetLevel = targetSession.levelRange.min;
    const prevActiveParty = prev.roster.filter((c) => prev.activePartyIds.includes(c.id));

    const leveledParty = prevActiveParty.map((pc) => {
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
          cur = applyPf2eLevelUp(cur);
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

  const handleCompleteSession = (
    record: CompletedSessionRecord,
    newFlags: string[],
    noticedSeedIds: string[],
    reputationGain: { faction: DebriefScene['factionAffected']; amount: number },
    survivingHp: Record<string, number>,
    extras?: SessionCompletionExtras,
    options?: { continueToNextSession?: boolean }
  ) => {
    const plannedNext = options?.continueToNextSession
      ? findNextRoadmapSessionInfo(campaign, record.sessionNumber)
      : null;

    updateActiveCampaign((prev) => {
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

      if (options?.continueToNextSession) {
        const nextInfo = findNextRoadmapSessionInfo(withSeeds, record.sessionNumber);
        if (nextInfo) {
          return prepareAndLaunchSessionOnState(withSeeds, nextInfo.sessionNumber, true);
        }
      }
      return withSeeds;
    });

    setActiveView(plannedNext ? 'session' : 'lodge');
  };

  // ---------- Downtime, Advancement & Vault Handlers ----------

  const handleEarnIncome = (
    pcId: string,
    skill: SkillKey,
    taskLevel: number,
    days: number
  ): EarnIncomeResult | null => {
    const pc = campaign.roster.find((c) => c.id === pcId);
    if (!pc) return null;
    const { sessionNumber: afterSessionNumber, remaining: availableDays, used } = getDowntimeBudget(campaign, pc);
    if (afterSessionNumber === 0 || pc.downtimeCompletedSession === afterSessionNumber || !Number.isInteger(days) || days < 1 || days > availableDays || !(pc.skills[skill]?.profRank > 0)) return null;

    const result = runEarnIncomeCheck(pc, skill, taskLevel, days, afterSessionNumber);
    updateActiveCampaign((prev) => ({
      ...prev,
      treasuryGp: Math.round(((prev.treasuryGp ?? 24) + result.totalGp) * 100) / 100,
      roster: prev.roster.map((c) =>
        c.id === pcId ? { ...c, downtimeCompletedSession: afterSessionNumber, downtimeUsage: { sessionNumber: afterSessionNumber, days: used + days } } : c
      ),
      downtimeLog: [result.record, ...(prev.downtimeLog ?? [])].slice(0, 40),
    }));
    return result;
  };

  const handleRecordDowntimeProject = (pcId: string, kind: DowntimeProject, days: number, description: string): boolean => {
    const pc = campaign.roster.find(c => c.id === pcId);
    if (!pc || !DOWNTIME_PROJECTS.includes(kind) || !description.trim() || !Number.isInteger(days) || days < 1 || days > getDowntimeBudget(campaign, pc).remaining) return false;
    updateActiveCampaign(prev => {
      const current = prev.roster.find(c => c.id === pcId);
      if (!current) return prev;
      const budget = getDowntimeBudget(prev, current);
      if (days > budget.remaining) return prev;
      const entry: DowntimeActivityRecord = {
        id: `project-${Date.now()}-${pcId}`, timestamp: new Date().toISOString(), afterSessionNumber: budget.sessionNumber,
        characterId: pcId, characterName: current.name, activityType: 'downtime_project', daysSpent: days,
        summary: `${current.name} reserved ${days}d for ${kind}: ${description.trim().slice(0, 240)} (GM adjudication required).`
      };
      return { ...prev, roster: prev.roster.map(c => c.id === pcId ? { ...c, downtimeUsage: { sessionNumber: budget.sessionNumber, days: budget.used + days } } : c), downtimeLog: [entry, ...(prev.downtimeLog ?? [])].slice(0, 40) };
    });
    return true;
  };

  const handleLevelUpCharacter = (pcId: string) => {
    updateActiveCampaign((prev) => {
      const target = prev.roster.find((c) => c.id === pcId);
      if (!target) return prev;
      const upgraded = applyPf2eLevelUp(target);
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
      const saleGp = item.equipmentSourceId ? Math.max(0,Math.floor(item.gpValue*50+1e-8)/100) : Math.max(1, Math.round(item.gpValue * 0.5 * 100) / 100);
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
      const targetPc = prev.roster.find((c) => c.id === pcId) ?? prev.roster[0];
      if (!targetPc) return prev;
      const consumable = item.equipmentSourceId ? null : matchLootToConsumable(item.name, `vault-${item.id}`);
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
