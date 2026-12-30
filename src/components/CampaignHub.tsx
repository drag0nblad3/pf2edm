import type {LevelAdvancementDraft} from '../lib/campaigns/levelAdvancementDraft';
import {campaignLevelReady} from '../lib/campaigns/milestoneAdvancement';
import { STARSTONE_CAMPAIGN_ID } from '../data/campaigns/definitions';
import { groupCampaignSaves } from '../data/campaigns/library';
import type { DowntimeProject } from '../lib/campaignDowntime';
import React, { useEffect, useMemo, useState } from 'react';
import { AttributeKey, CampaignState, CharacterSheet, SessionModule } from '../types/pf2e';
import { validatePartyForSession } from '../lib/pf2eRules';
import {
  buildChatHandoffPacket,
  buildOpeningPartyExportPacket,
  buildPartyJsonExport,
  downloadTextFile,
  parseImportedSessionJson,
} from '../lib/handoffPacket';
import { countSessionTokenReadiness } from '../lib/sessionPrep';
import type { MerchantOffer } from '../lib/merchantStock';
import {
  EarnIncomeResult,
  type IncomeSkill,
  parseCampaignBackupJson,
  validateSessionModule,
} from '../lib/campaignEngine';
import { createStarterRoster } from '../lib/pathbuilderParser';
import { useInspect } from './InspectOverlay';
import type { DeviceBackupControls } from './DeviceBackup';
import type {RuneTransferResult} from '../lib/runeTransfer';
import type {AnyRuneTransferRequest} from '../lib/vaultCarriers';
import { findNextRoadmapSessionInfo } from '../lib/roadmapSessionBuilder';

export type LodgeTab = 'desk' | 'roadmap' | 'downtime' | 'chronicle';

export interface NewCampaignSlotOptions {
  partyName: string;
  campaignDefinitionId?: string;
  campaignTitle?: string;
  mode: 'pick_iconics' | 'custom_empty' | 'clone_roster';
  selectedIconicIds?: string[];
  includeReserveIconics?: boolean;
  /** PF2e Free Archetype variant rule (an extra archetype feat at every even level). */
  freeArchetype?: boolean;
}

interface CampaignHubProps {
  /** Saves and restores every playthrough on this device. */
  backup: DeviceBackupControls;
  campaign: CampaignState;
  allCampaigns: CampaignState[];
  activeParty: CharacterSheet[];
  onSelectCampaignSlot: (campaignId: string) => void;
  onCreateCampaignSlot: (options: NewCampaignSlotOptions) => void;
  onRenameCampaignSlot: (campaignId: string, newName: string) => void;
  onSetFreeArchetype?: (campaignId: string, enabled: boolean) => void;
  onSetAmmunitionTracking?: (campaignId: string, enabled: boolean) => void;
  onDeleteCampaignSlot: (campaignId: string) => void;
  onStartSession: (sessionId: string) => void;
  onContinueToNextSession: (targetSessionNumber?: number) => void;
  onPrepareSessionTokens: (sessionId: string) => { totalTokens: number; newlyGenerated: number };
  onImportNextSession: (session: SessionModule) => void;
  onGoToRoster: () => void;
  onEarnIncome: (pcId: string, skill: IncomeSkill, taskLevel: number, days: number,useAssurance?:boolean) => EarnIncomeResult | null;
  onRecordDowntimeProject: (pcId: string, kind: DowntimeProject, days: number, description: string) => boolean;
  onLevelUpCharacter: (pcId: string, boosts?: readonly AttributeKey[], draft?:LevelAdvancementDraft) => void;
  onSaveLevelDraft: (pcId:string,draft?:LevelAdvancementDraft)=>void;
  onBuyLodgeSupply: (item: MerchantOffer, targetPcId: string) => void;
  onSellVaultItem: (itemId: string) => void;
  onAssignVaultItem: (itemId: string, pcId: string) => void;
  onTransferRune: (req: AnyRuneTransferRequest) => RuneTransferResult;
  onLearnFormula?: (pcId: string, sourceId: string, grantKey?: string) => string | undefined;
  onRestoreCampaignBackup: (restored: CampaignState) => void;
  onSyncBlueprintsToLevel?: (targetLevel: number) => void;
  onDispatchApAction?: (
    subsystemId: string,
    action: { readonly type: string; readonly [key: string]: unknown },
  ) => { readonly ok: boolean; readonly message: string };
  onOpenImport?: () => void;
  onOpenArena?: () => void;
  onOpenLiveDm?: () => void;
}

function useCampaignHubController({
  campaign,
  allCampaigns,
  activeParty,
  onSelectCampaignSlot,
  onCreateCampaignSlot,
  onRenameCampaignSlot,
  onSetFreeArchetype,
  onSetAmmunitionTracking,
  onDeleteCampaignSlot,
  onStartSession,
  onContinueToNextSession,
  onPrepareSessionTokens,
  onImportNextSession,
  onGoToRoster,
  onEarnIncome,
  onRecordDowntimeProject,
  onLevelUpCharacter,
  onSaveLevelDraft,
  onBuyLodgeSupply,
  onSellVaultItem,
  onAssignVaultItem,
  onTransferRune,
  onLearnFormula,
  onRestoreCampaignBackup,
  onSyncBlueprintsToLevel,
}: CampaignHubProps) {
  const pickDefaultSessionId = (c: CampaignState): string => {
    if (c.activeSessionId) return c.activeSessionId;
    const completedNums = new Set(c.completedSessions.map((rec) => rec.sessionNumber));
    const nextUnplayed = c.sessions.find((s) => !completedNums.has(s.sessionNumber));
    return nextUnplayed?.id ?? c.sessions[c.sessions.length - 1]?.id ?? '';
  };

  const [lodgeTab, setLodgeTab] = useState<LodgeTab>('desk');
  const [selectedSessionId, setSelectedSessionId] = useState<string>(() =>
    pickDefaultSessionId(campaign)
  );

  // New Campaign Save Slot Creator state
  const [showNewSlotCreator, setShowNewSlotCreator] = useState(false);
  const [newPartyName, setNewPartyName] = useState('');
  const [newDefinitionId, setNewDefinitionId] = useState(STARSTONE_CAMPAIGN_ID);
  const [newPartyMode, setNewPartyMode] = useState<NewCampaignSlotOptions['mode']>('pick_iconics');
  const [selectedIconicIds, setSelectedIconicIds] = useState<string[]>([]);
  const [includeReserveIconics, setIncludeReserveIconics] = useState<boolean>(false);
  const [newFreeArchetype, setNewFreeArchetype] = useState<boolean>(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [editingSlotName, setEditingSlotName] = useState('');
  const [confirmDeleteSlotId, setConfirmDeleteSlotId] = useState<string | null>(null);
  const [quickRestoreError, setQuickRestoreError] = useState<string | null>(null);
  const [quickRestoreNotice, setQuickRestoreNotice] = useState<string | null>(null);

  const iconicPregens = useMemo(() => {
    const startLevel =
      getAdventurePathModule(newDefinitionId)?.startingLevel ??
      (newDefinitionId === STARSTONE_CAMPAIGN_ID ? 1 : 2);
    return createStarterRoster(startLevel === 1 ? 1 : 2);
  }, [newDefinitionId]);
  const campaignLibrary = useMemo(() => groupCampaignSaves(allCampaigns), [allCampaigns]);
  const openNewPlaythrough = (definitionId: string) => {
    setNewDefinitionId(definitionId);
    setShowNewSlotCreator(true);
  };

  // Session Handoff / Importer state
  const [copiedPacket, setCopiedPacket] = useState(false);
  const [copiedPartyExport, setCopiedPartyExport] = useState(false);
  const [tokenPrepNotice, setTokenPrepNotice] = useState<string | null>(null);
  const [showImportSession, setShowImportSession] = useState(false);
  const [sessionJsonText, setSessionJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<SessionModule | null>(null);

  // Collapsible UI Sections
  const [showHandoffSection, setShowHandoffSection] = useState(false);
  // Desktops have a side column for these; phones start them closed below the next session.
  const [roomy] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const [showLedgerSection, setShowLedgerSection] = useState(roomy);
  const [showFactionsSection, setShowFactionsSection] = useState(roomy);
  const [showContactsSection, setShowContactsSection] = useState(false);
  const { longPressProps } = useInspect();

  // Keep selectedSessionId synced whenever user switches campaign save slots or finishes a session
  useEffect(() => {
    setSelectedSessionId(pickDefaultSessionId(campaign));
  }, [campaign.id, campaign.activeSessionId, campaign.sessions, campaign.completedSessions.length]);

  const treasuryGp = campaign.treasuryGp ?? 24;
  const pendingLevelCount = activeParty.filter(pc=>campaignLevelReady(campaign,pc)).length;
  const completedSessionNums = new Set(campaign.completedSessions.map((c) => c.sessionNumber));
  const nextRoadmapSession = findNextRoadmapSessionInfo(campaign);

  const activeSession =
    campaign.sessions.find((s) => s.id === selectedSessionId) ??
    campaign.sessions[campaign.sessions.length - 1];

  const gate = activeSession
    ? validatePartyForSession(activeParty, activeSession.levelRange)
    : { valid: false, reasons: ['No session loaded.'], outOfRangeIds: [], averageLevel: 1 };

  const tokenStatus = activeSession
    ? countSessionTokenReadiness(activeParty, activeSession)
    : null;

  const handleToggleIconicPick = (iconicId: string) => {
    setSelectedIconicIds((prev) => {
      if (prev.includes(iconicId)) {
        return prev.filter((id) => id !== iconicId);
      }
      if (prev.length >= 4) return prev;
      return [...prev, iconicId];
    });
  };

  const handlePickRandomFour = () => {
    const shuffled = [...iconicPregens].sort(() => Math.random() - 0.5);
    setSelectedIconicIds(shuffled.slice(0, 4).map((c) => c.id));
  };

  const handleCreateSlotSubmit = () => {
    onCreateCampaignSlot({
      partyName: newPartyName,
      campaignDefinitionId: newDefinitionId,
      mode: newPartyMode,
      selectedIconicIds,
      includeReserveIconics,
      freeArchetype: newFreeArchetype,
    });
    setNewFreeArchetype(false);
    setShowNewSlotCreator(false);
    setNewPartyName('');
    setNewDefinitionId(STARSTONE_CAMPAIGN_ID);
    setNewPartyMode('pick_iconics');
    setSelectedIconicIds([]);
    setIncludeReserveIconics(false);
  };

  const handleQuickRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQuickRestoreError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseCampaignBackupJson(String(reader.result ?? ''));
        if (!window.confirm('Import this campaign as a separate copy if its ID already exists? In-progress expeditions are not included in this older backup format.')) return;
        onRestoreCampaignBackup(parsed);
        setQuickRestoreNotice(`Loaded "${parsed.partyName || parsed.campaignTitle}" into your Campaign Save Slots.`);
        setTimeout(() => setQuickRestoreNotice(null), 4000);
      } catch (err) {
        setQuickRestoreError(err instanceof Error ? err.message : 'Invalid campaign backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyHandoff = () => {
    const packet = buildChatHandoffPacket(campaign);
    navigator.clipboard?.writeText(packet);
    setCopiedPacket(true);
    setTimeout(() => setCopiedPacket(false), 2500);
  };

  const handleCopyPartyExport = () => {
    const dossier = buildOpeningPartyExportPacket(activeParty, campaign.campaignTitle, campaign.roster);
    navigator.clipboard?.writeText(dossier);
    setCopiedPartyExport(true);
    setTimeout(() => setCopiedPartyExport(false), 2500);
  };

  const handleDownloadPartyMd = () => {
    const dossier = buildOpeningPartyExportPacket(activeParty, campaign.campaignTitle, campaign.roster);
    downloadTextFile('wayfinder-party-opening-export.md', dossier, 'text/markdown;charset=utf-8');
  };

  const handleDownloadPartyJson = () => {
    const json = buildPartyJsonExport(activeParty, campaign.roster);
    downloadTextFile('wayfinder-party-export.json', json, 'application/json;charset=utf-8');
  };

  const handlePrepareTokensClick = () => {
    if (!activeSession) return;
    const res = onPrepareSessionTokens(activeSession.id);
    setTokenPrepNotice(
      res.newlyGenerated > 0
        ? `Pre-generated ${res.newlyGenerated} new art tokens — all ${res.totalTokens} session tokens ready for battle mats.`
        : `All ${res.totalTokens} session tokens (PCs, companions, NPCs & foes) are already prepared.`
    );
    setTimeout(() => setTokenPrepNotice(null), 5000);
  };

  const handlePreviewSessionImport = () => {
    setImportError(null);
    try {
      const parsed = parseImportedSessionJson(sessionJsonText);
      const report = validateSessionModule(parsed);
      if (!report.valid) {
        setImportError(report.errors.join(' '));
        setImportPreview(null);
        return;
      }
      setImportPreview(parsed);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid Session JSON.');
      setImportPreview(null);
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setSessionJsonText(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!importPreview) return;
    onImportNextSession(importPreview);
    setSelectedSessionId(importPreview.id);
    setShowImportSession(false);
    setSessionJsonText('');
    setImportPreview(null);
  };

  const discoveredClues = campaign.foreshadowingLedger.filter(
    (s) => s.status === 'noticed' || s.status === 'paidOff'
  );
  const hiddenClues = campaign.foreshadowingLedger.filter(
    (s) => s.status === 'seeded' || s.status === 'missed'
  );

  return { campaign, allCampaigns, activeParty, onSelectCampaignSlot, onRenameCampaignSlot, onSetFreeArchetype, onSetAmmunitionTracking, onDeleteCampaignSlot, onStartSession, onContinueToNextSession, onImportNextSession, onGoToRoster, onEarnIncome, onRecordDowntimeProject, onLevelUpCharacter, onSaveLevelDraft, onBuyLodgeSupply, onSellVaultItem, onAssignVaultItem, onTransferRune, onLearnFormula, onRestoreCampaignBackup, onSyncBlueprintsToLevel, lodgeTab, setLodgeTab, setSelectedSessionId, showNewSlotCreator, setShowNewSlotCreator, newPartyName, setNewPartyName, newDefinitionId, setNewDefinitionId, newPartyMode, setNewPartyMode, selectedIconicIds, setSelectedIconicIds, includeReserveIconics, setIncludeReserveIconics, newFreeArchetype, setNewFreeArchetype, editingSlotId, setEditingSlotId, editingSlotName, setEditingSlotName, confirmDeleteSlotId, setConfirmDeleteSlotId, quickRestoreError, quickRestoreNotice, iconicPregens, campaignLibrary, openNewPlaythrough, copiedPacket, copiedPartyExport, tokenPrepNotice, showImportSession, setShowImportSession, sessionJsonText, setSessionJsonText, importError, importPreview, showHandoffSection, setShowHandoffSection, showLedgerSection, setShowLedgerSection, showFactionsSection, setShowFactionsSection, showContactsSection, setShowContactsSection, longPressProps, treasuryGp, pendingLevelCount, completedSessionNums, nextRoadmapSession, activeSession, gate, tokenStatus, handleToggleIconicPick, handlePickRandomFour, handleCreateSlotSubmit, handleQuickRestoreBackup, handleCopyHandoff, handleCopyPartyExport, handleDownloadPartyMd, handleDownloadPartyJson, handlePrepareTokensClick, handlePreviewSessionImport, handleFileImport, handleConfirmImport, discoveredClues, hiddenClues };
}

export type CampaignHubViewContext = ReturnType<typeof useCampaignHubController>;
import { ArrowLeft } from 'lucide-react';
import { CampaignHubHeader } from './CampaignHubHeader';
import { CampaignHubWorkspace } from './CampaignHubWorkspace';
import { FrontPageHome } from './FrontPageHome';
import { SunboughCampusHub } from './ap/SunboughCampusHub';
import { AshesBastionHub } from './ap/AshesBastionHub';
import { getAdventurePathModule } from '../lib/campaigns/apFramework/registry';

export const CampaignHub: React.FC<CampaignHubProps> = (props) => {
  const context = useCampaignHubController(props);
  const [homeMode, setHomeMode] = useState<'home' | 'hub'>('home');
  const apModule = getAdventurePathModule(props.campaign.campaignDefinitionId);
  const usesCampusHub = Boolean(
    apModule?.customModes?.some((m) => m.id === 'campus-hub' && m.replacesDefaultHub),
  );
  const usesBastionHub = Boolean(
    apModule?.customModes?.some((m) => m.id === 'bastion-vigil' && m.replacesDefaultHub),
  );

  if (homeMode === 'home') {
    return (
      <div className="max-w-[1040px] mx-auto px-2.5 md:px-5 py-2.5 md:py-5 pb-20 md:pb-10">
        <FrontPageHome
          onOpenLiveDm={props.onOpenLiveDm}
          context={context}
          backup={props.backup}
          onOpenHub={(initialTab) => {
            if (initialTab) context.setLodgeTab(initialTab);
            setHomeMode('hub');
          }}
          onOpenImport={props.onOpenImport}
          onOpenArena={props.onOpenArena}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-2.5 md:px-5 py-2.5 md:py-3 pb-20 md:pb-8 space-y-3 md:space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setHomeMode('home')}
          className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg border border-white/15 bg-[#1A1F2B] hover:border-[#D4A24C]/60 text-xs font-semibold text-[#D1D5DB] hover:text-[#F3F4F6] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#D4A24C]" />
          <span>Back to Home</span>
        </button>
      </div>
      <CampaignHubHeader context={context} backup={props.backup} />

      {usesCampusHub && props.onDispatchApAction ? (
        <SunboughCampusHub
          campaign={props.campaign}
          activeParty={props.activeParty}
          onGoToRoster={props.onGoToRoster}
          onStartSession={props.onStartSession}
          onDispatchApAction={props.onDispatchApAction}
        />
      ) : usesBastionHub && props.onDispatchApAction ? (
        <AshesBastionHub
          campaign={props.campaign}
          activeParty={props.activeParty}
          onGoToRoster={props.onGoToRoster}
          onStartSession={props.onStartSession}
          onDispatchApAction={props.onDispatchApAction}
        />
      ) : (
        <CampaignHubWorkspace context={context} backup={props.backup} />
      )}
    </div>
  );
};
