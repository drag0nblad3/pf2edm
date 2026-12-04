import { CAMPAIGN_DEFINITIONS, STARSTONE_CAMPAIGN_ID, CUSTOM_CAMPAIGN_ID } from '../data/campaigns/definitions';
import type { DowntimeProject } from '../lib/campaignDowntime';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpCircle,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Download,
  FileJson,
  HardDriveUpload,
  Map,
  Pencil,
  Play,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wand2,
} from 'lucide-react';
import { CampaignState, CharacterSheet, SessionModule, SkillKey } from '../types/pf2e';
import { formatSessionLevelLabel, validatePartyForSession } from '../lib/pf2eRules';
import {
  buildChatHandoffPacket,
  buildOpeningPartyExportPacket,
  buildPartyJsonExport,
  downloadTextFile,
  parseImportedSessionJson,
} from '../lib/handoffPacket';
import { countSessionTokenReadiness } from '../lib/sessionPrep';
import { ASSET_IMAGES, NPC_PORTRAITS } from '../data/initialCampaign';
import type { MerchantOffer } from '../lib/merchantStock';
import {
  EarnIncomeResult,
  formatGpAmount,
  parseCampaignBackupJson,
  validateSessionModule,
} from '../lib/campaignEngine';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { createStarterRoster } from '../lib/pathbuilderParser';
import { buildCharacterInspect, useInspect } from './InspectOverlay';
import { DmOnly } from '../lib/dmMode';
import {
  ArcRoadmapPanel,
  ChronicleSavesPanel,
  DowntimeVaultPanel,
} from './CampaignFrameworkPanels';
import { RuneTransferRequest, RuneTransferResult } from '../lib/runeTransfer';
import { findNextRoadmapSessionInfo } from '../lib/roadmapSessionBuilder';

type LodgeTab = 'desk' | 'roadmap' | 'downtime' | 'chronicle';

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
  campaign: CampaignState;
  allCampaigns: CampaignState[];
  activeParty: CharacterSheet[];
  onSelectCampaignSlot: (campaignId: string) => void;
  onCreateCampaignSlot: (options: NewCampaignSlotOptions) => void;
  onRenameCampaignSlot: (campaignId: string, newName: string) => void;
  onSetFreeArchetype?: (campaignId: string, enabled: boolean) => void;
  onDeleteCampaignSlot: (campaignId: string) => void;
  onStartSession: (sessionId: string) => void;
  onContinueToNextSession: (targetSessionNumber?: number) => void;
  onPrepareSessionTokens: (sessionId: string) => { totalTokens: number; newlyGenerated: number };
  onImportNextSession: (session: SessionModule) => void;
  onGoToRoster: () => void;
  onEarnIncome: (pcId: string, skill: SkillKey, taskLevel: number, days: number) => EarnIncomeResult | null;
  onRecordDowntimeProject: (pcId: string, kind: DowntimeProject, days: number, description: string) => boolean;
  onLevelUpCharacter: (pcId: string) => void;
  onBuyLodgeSupply: (item: MerchantOffer, targetPcId: string) => void;
  onSellVaultItem: (itemId: string) => void;
  onAssignVaultItem: (itemId: string, pcId: string) => void;
  onPackVaultConsumable: (itemId: string, pcId: string) => void;
  onTransferRune: (req: RuneTransferRequest) => RuneTransferResult;
  onRestoreCampaignBackup: (restored: CampaignState) => void;
  onSyncBlueprintsToLevel?: (targetLevel: number) => void;
}

export const CampaignHub: React.FC<CampaignHubProps> = ({
  campaign,
  allCampaigns,
  activeParty,
  onSelectCampaignSlot,
  onCreateCampaignSlot,
  onRenameCampaignSlot,
  onSetFreeArchetype,
  onDeleteCampaignSlot,
  onStartSession,
  onContinueToNextSession,
  onPrepareSessionTokens,
  onImportNextSession,
  onGoToRoster,
  onEarnIncome,
  onRecordDowntimeProject,
  onLevelUpCharacter,
  onBuyLodgeSupply,
  onSellVaultItem,
  onAssignVaultItem,
  onPackVaultConsumable,
  onTransferRune,
  onRestoreCampaignBackup,
  onSyncBlueprintsToLevel,
}) => {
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
  const [newCampaignTitle, setNewCampaignTitle] = useState('');
  const [newPartyMode, setNewPartyMode] = useState<NewCampaignSlotOptions['mode']>('pick_iconics');
  const [selectedIconicIds, setSelectedIconicIds] = useState<string[]>([]);
  const [includeReserveIconics, setIncludeReserveIconics] = useState<boolean>(false);
  const [newFreeArchetype, setNewFreeArchetype] = useState<boolean>(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [editingSlotName, setEditingSlotName] = useState('');
  const [confirmDeleteSlotId, setConfirmDeleteSlotId] = useState<string | null>(null);
  const [quickRestoreError, setQuickRestoreError] = useState<string | null>(null);
  const [quickRestoreNotice, setQuickRestoreNotice] = useState<string | null>(null);

  const iconicPregens = useMemo(() => createStarterRoster(), []);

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
  const [showLedgerSection, setShowLedgerSection] = useState(true);
  const [showFactionsSection, setShowFactionsSection] = useState(true);
  const [showContactsSection, setShowContactsSection] = useState(false);
  const { longPressProps } = useInspect();

  // Keep selectedSessionId synced whenever user switches campaign save slots or finishes a session
  useEffect(() => {
    setSelectedSessionId(pickDefaultSessionId(campaign));
  }, [campaign.id, campaign.activeSessionId, campaign.sessions, campaign.completedSessions.length]);

  const treasuryGp = campaign.treasuryGp ?? 24;
  const pendingLevelCount = activeParty.filter((pc) => pc.pendingLevelUp || pc.xp >= 1000).length;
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
      campaignTitle: newCampaignTitle,
      mode: newPartyMode,
      selectedIconicIds,
      includeReserveIconics,
      freeArchetype: newFreeArchetype,
    });
    setNewFreeArchetype(false);
    setShowNewSlotCreator(false);
    setNewPartyName('');
    setNewDefinitionId(STARSTONE_CAMPAIGN_ID);
    setNewCampaignTitle('');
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

  return (
    <div className="max-w-[1440px] mx-auto px-3 md:px-5 py-3 pb-16 md:pb-8 space-y-4">
      {/* Compact Editorial Banner */}
      <section className="relative rounded-xl overflow-hidden border border-white/10 bg-[#1A1F2B]">
        <div className="h-28 md:h-36 w-full relative">
          <img
            src={ASSET_IMAGES.grandLodgeHero}
            alt="Grand Lodge of Absalom"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#11141B] via-[#11141B]/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#11141B]/90 via-[#11141B]/35 to-transparent" />
          <div className="absolute inset-x-4 bottom-3 md:inset-x-5 md:bottom-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
            <div className="space-y-0.5 max-w-2xl">
              <div className="text-[11px] uppercase tracking-widest text-[#E5B85C] font-semibold">
                {campaign.lodgeName} · Pathfinder 2e Remastered
              </div>
              <h1 className="font-display text-xl md:text-3xl font-bold text-[#F3F4F6] tracking-tight">
                {campaign.campaignTitle}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowNewSlotCreator((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Start New Campaign</span>
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md bg-[#11141B]/85 hover:bg-[#11141B] border border-white/20 text-[#F3F4F6] text-xs font-medium whitespace-nowrap cursor-pointer">
                <HardDriveUpload className="w-3.5 h-3.5 text-[#D4A24C]" />
                <span>Load Backup</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleQuickRestoreBackup}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </section>

      {quickRestoreNotice && (
        <div className="rounded-lg bg-[#62C38E]/10 border border-[#62C38E]/35 px-3.5 py-2 text-xs text-[#62C38E]">
          {quickRestoreNotice}
        </div>
      )}
      {quickRestoreError && (
        <div className="rounded-lg bg-[#E26A66]/10 border border-[#E26A66]/35 px-3.5 py-2 text-xs text-[#E26A66]">
          {quickRestoreError}
        </div>
      )}

      {/* ==================== FRONT-PAGE CAMPAIGN SAVE SLOTS ==================== */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 md:p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-base md:text-lg font-bold text-[#F3F4F6]">
              Continue a Campaign or Start a New Party
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Each campaign save slot keeps its own party members, treasury, loot vault, world flags, and session history.
            </p>
          </div>
          <span className="text-xs text-[#9CA3AF] tabular-nums">
            {allCampaigns.length} {allCampaigns.length === 1 ? 'Saved Campaign' : 'Saved Campaigns'}
          </span>
        </div>

        {/* Inline New Campaign Slot Creator */}
        {showNewSlotCreator && (
          <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/45 p-3.5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-display text-sm md:text-base font-bold text-[#E5B85C]">
                Create New Campaign Save Slot
              </div>
              <button
                type="button"
                onClick={() => setShowNewSlotCreator(false)}
                className="text-xs text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-[#B4BAC6] font-medium">Campaign</span>
              <select value={newDefinitionId} onChange={e => setNewDefinitionId(e.target.value)} className="w-full px-3 py-2 rounded-md bg-[#1A1F2B] border border-white/15 text-sm text-[#F3F4F6]">
                {CAMPAIGN_DEFINITIONS.map(def => <option key={def.id} value={def.id}>{def.title}</option>)}
              </select>
            </label>
            {newDefinitionId === CUSTOM_CAMPAIGN_ID && <label className="block space-y-1 text-xs">
              <span className="text-[#B4BAC6] font-medium">Custom Campaign Title</span>
              <input value={newCampaignTitle} onChange={e => setNewCampaignTitle(e.target.value)} placeholder="Your adventure's title" className="w-full px-3 py-2 rounded-md bg-[#1A1F2B] border border-white/15 text-sm text-[#F3F4F6]" />
              <span className="text-[#9CA3AF]">Starts without story sessions. Import your own session modules.</span>
            </label>}
            <label className="block space-y-1 text-xs">
              <span className="text-[#B4BAC6] font-medium">Party / Campaign Slot Name</span>
              <input
                type="text"
                value={newPartyName}
                onChange={(e) => setNewPartyName(e.target.value)}
                placeholder="e.g. The Bronze Wayfinders, Absalom Irregulars..."
                className="w-full px-3 py-2 min-h-[38px] rounded-md bg-[#1A1F2B] border border-white/15 text-sm text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-[#D4A24C]"
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
              {(
                [
                  {
                    id: 'pick_iconics',
                    title: 'Select from Iconic Pregens',
                    desc: 'Manually choose up to 4 heroes from 14 Pathfinder Iconics (no forced default four).',
                  },
                  {
                    id: 'custom_empty',
                    title: 'Start Empty (Custom / Pathbuilder)',
                    desc: 'Begin with a blank party slot and open the Character Builder & Pathbuilder 2e Importer.',
                  },
                  {
                    id: 'clone_roster',
                    title: 'Reuse Current Slot’s Heroes',
                    desc: 'Start a fresh Session 1 history using copies of your current save slot’s roster.',
                  },
                ] as Array<{ id: NewCampaignSlotOptions['mode']; title: string; desc: string }>
              ).map((opt) => {
                const selected = newPartyMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewPartyMode(opt.id)}
                    className={`text-left rounded-lg p-3 border transition-colors cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-[#D4A24C]/15 border-[#D4A24C]/60'
                        : 'bg-[#1A1F2B] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className={`font-semibold ${selected ? 'text-[#E5B85C]' : 'text-[#F3F4F6]'}`}>
                      {opt.title}
                    </div>
                    <p className="text-[11px] text-[#9CA3AF] leading-snug">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Manual Iconic Pregen Picker */}
            {newPartyMode === 'pick_iconics' && (
              <div className="space-y-2.5 pt-1 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-[#F3F4F6]">
                      Choose Your Starting Party ({selectedIconicIds.length}/4 selected)
                    </span>
                    <span className="text-[11px] text-[#9CA3AF] ml-2">
                      Tap to select · Long-press to inspect stats
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePickRandomFour}
                      className="px-2.5 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[11px] font-medium text-[#E5B85C] cursor-pointer"
                    >
                      Random 4
                    </button>
                    {selectedIconicIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedIconicIds([])}
                        className="px-2.5 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#9CA3AF] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {iconicPregens.map((pc) => {
                    const isPicked = selectedIconicIds.includes(pc.id);
                    const disabled = !isPicked && selectedIconicIds.length >= 4;
                    return (
                      <button
                        key={pc.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleToggleIconicPick(pc.id)}
                        {...longPressProps(() => buildCharacterInspect(pc))}
                        className={`text-left rounded-lg p-2.5 border transition-colors cursor-pointer space-y-1 ${
                          isPicked
                            ? 'bg-[#D4A24C]/18 border-[#D4A24C]/75'
                            : disabled
                            ? 'bg-[#1A1F2B]/50 border-white/5 opacity-45 cursor-not-allowed'
                            : 'bg-[#1A1F2B] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            {pc.portraitUrl ? (
                              <img
                                src={pc.portraitUrl}
                                alt={pc.name}
                                referrerPolicy="no-referrer"
                                className="w-7 h-7 rounded-full object-cover object-top ring-1 ring-[#D4A24C]/55 shrink-0"
                              />
                            ) : (
                              <div
                                className="w-7 h-7 rounded-full flex items-center justify-center font-display font-bold text-[10px] text-[#F3F4F6] ring-1 ring-white/20 shrink-0"
                                style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                              >
                                {getCharacterInitials(pc.name)}
                              </div>
                            )}
                            <span className="text-xs font-semibold text-[#F3F4F6] truncate">
                              {pc.name}
                            </span>
                          </div>
                          {isPicked && <Check className="w-3.5 h-3.5 text-[#62C38E] shrink-0" />}
                        </div>
                        <div className="text-[11px] text-[#D1D5DB] truncate tabular-nums">
                          Lvl {pc.level} {pc.ancestry} {pc.className}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF] truncate">
                          {pc.subclass || pc.faction}
                          {pc.companions?.length ? ` · +${pc.companions[0].name}` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#B4BAC6] cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={includeReserveIconics}
                    onChange={(e) => setIncludeReserveIconics(e.target.checked)}
                    className="rounded border-white/20 bg-[#1A1F2B] accent-[#D4A24C]"
                  />
                  <span>Also keep unselected Iconics in this campaign’s Lodge reserve</span>
                </label>
              </div>
            )}

            {/* Variant Rules */}
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-xs font-semibold text-[#F3F4F6]">Variant Rules</div>
              <label className="flex items-start gap-2 text-xs text-[#B4BAC6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newFreeArchetype}
                  onChange={(e) => setNewFreeArchetype(e.target.checked)}
                  className="mt-0.5 rounded border-white/20 bg-[#1A1F2B] accent-[#D4A24C]"
                />
                <span>
                  <span className="font-medium text-[#E5B85C]">Free Archetype</span>
                  <span className="block text-[11px] text-[#9CA3AF] leading-snug">
                    Every character gets an extra archetype feat at 2nd level and every even level after. Imports and the builder check
                    for it. Iconics don’t use it.
                  </span>
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[#9CA3AF]">
                {newPartyMode === 'pick_iconics'
                  ? selectedIconicIds.length === 4
                    ? 'Full 4-character squad selected and ready for Session 1.'
                    : selectedIconicIds.length > 0
                    ? `${selectedIconicIds.length} selected — you can add remaining custom heroes in Roster right after.`
                    : 'Pick 1–4 Iconics above, or switch to Start Empty to build a fully custom party.'
                  : newPartyMode === 'custom_empty'
                  ? 'Opens Roster & Pathbuilder 2e Importer right after creating the save slot.'
                  : 'Clones your current roster into a fresh Session 1 campaign save slot.'}
              </span>
              <button
                type="button"
                disabled={newPartyMode === 'pick_iconics' && selectedIconicIds.length === 0}
                onClick={handleCreateSlotSubmit}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {newPartyMode === 'pick_iconics' && selectedIconicIds.length > 0
                    ? `Create Campaign (${selectedIconicIds.length} ${selectedIconicIds.length === 1 ? 'Hero' : 'Heroes'})`
                    : 'Create Campaign Slot'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Saved Campaign Slots Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {allCampaigns.map((slot) => {
            const isLoaded = slot.id === campaign.id;
            const slotParty = slot.roster.filter((c) => slot.activePartyIds.includes(c.id));
            const slotActiveSession =
              slot.sessions.find((s) => s.id === slot.activeSessionId) ??
              slot.sessions[slot.sessions.length - 1];
            const slotGate = slotActiveSession
              ? validatePartyForSession(slotParty, slotActiveSession.levelRange)
              : { valid: false, reasons: [] as string[], outOfRangeIds: [] as string[], averageLevel: 1 };
            const isEditing = editingSlotId === slot.id;
            const isConfirmingDelete = confirmDeleteSlotId === slot.id;
            const hasInProgressSession = Boolean(slot.activeSessionId);

            return (
              <div
                key={slot.id}
                {...longPressProps(() => ({
                  title: slot.partyName || slot.campaignTitle,
                  subtitle: `Campaign Save Slot · Act ${slot.currentAct}`,
                  badge: isLoaded ? 'Loaded' : 'Saved',
                  accent: isLoaded ? 'gold' : 'blue',
                  stats: [
                    { label: 'Treasury', value: formatGpAmount(slot.treasuryGp ?? 24) },
                    { label: 'Chronicles', value: `${slot.completedSessions.length}` },
                    { label: 'World Flags', value: `${slot.worldFlags.length}` },
                    { label: 'Roster', value: `${slot.roster.length} Agents` },
                  ],
                  sections: [
                    {
                      heading: 'Deployed Party',
                      body:
                        slotParty.length > 0
                          ? slotParty.map((p) => `${p.name} (Lvl ${p.level} ${p.className})`).join('\n')
                          : 'No active squad deployed.',
                    },
                  ],
                }))}
                className={`rounded-lg bg-[#11141B] border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                  isLoaded ? 'border-[#D4A24C]/65' : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="space-y-2.5">
                  {/* Slot Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingSlotName}
                            onChange={(e) => setEditingSlotName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                onRenameCampaignSlot(slot.id, editingSlotName);
                                setEditingSlotId(null);
                              } else if (e.key === 'Escape') {
                                setEditingSlotId(null);
                              }
                            }}
                            autoFocus
                            className="w-full px-2 py-1 rounded bg-[#1A1F2B] border border-[#D4A24C]/55 text-xs text-[#F3F4F6] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onRenameCampaignSlot(slot.id, editingSlotName);
                              setEditingSlotId(null);
                            }}
                            className="p-1.5 rounded bg-[#62C38E] text-[#11141B] cursor-pointer"
                            title="Save name"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display text-sm md:text-base font-bold text-[#F3F4F6] truncate">
                            {slot.partyName || slot.campaignTitle}
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSlotId(slot.id);
                              setEditingSlotName(slot.partyName || slot.campaignTitle);
                            }}
                            className="p-1 text-[#9CA3AF] hover:text-[#E5B85C] cursor-pointer shrink-0"
                            title="Rename campaign slot"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      <div className="text-[11px] text-[#9CA3AF] tabular-nums">
                        Act {slot.currentAct} · {slot.completedSessions.length} Completed ·{' '}
                        <span className="text-[#E5B85C]">{formatGpAmount(slot.treasuryGp ?? 24)}</span>
                        {hasInProgressSession ? ' · Session Active' : ''}
                      </div>
                      {(slot.variantRules?.freeArchetype || (isLoaded && onSetFreeArchetype)) && (
                        <button
                          type="button"
                          disabled={!isLoaded || !onSetFreeArchetype}
                          onClick={() => onSetFreeArchetype?.(slot.id, !slot.variantRules?.freeArchetype)}
                          title={
                            isLoaded
                              ? 'Toggle the Free Archetype variant rule for this campaign'
                              : 'This campaign uses the Free Archetype variant rule'
                          }
                          className={`mt-1 inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-medium ${
                            slot.variantRules?.freeArchetype
                              ? 'border-[#D4A24C]/60 bg-[#D4A24C]/15 text-[#E5B85C]'
                              : 'border-white/15 text-[#6B7280]'
                          } ${isLoaded && onSetFreeArchetype ? 'cursor-pointer hover:border-[#D4A24C]/80' : 'cursor-default'}`}
                        >
                          Free Archetype: {slot.variantRules?.freeArchetype ? 'On' : 'Off'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isLoaded && (
                        <span className="text-[11px] font-semibold text-[#E5B85C]">Selected</span>
                      )}
                      {allCampaigns.length > 1 && !isConfirmingDelete && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlotId(slot.id)}
                          className="p-1 text-[#6B7280] hover:text-[#E26A66] cursor-pointer"
                          title="Delete save slot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isConfirmingDelete && (
                    <div className="rounded bg-[#E26A66]/10 border border-[#E26A66]/40 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#E26A66] font-medium">Delete this save slot?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCampaignSlot(slot.id);
                            setConfirmDeleteSlotId(null);
                          }}
                          className="px-2 py-1 rounded bg-[#E26A66] text-[#11141B] font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlotId(null)}
                          className="px-2 py-1 rounded bg-white/10 text-[#D1D5DB] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Party Members Strip */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {slotParty.map((pc) => (
                      <div
                        key={pc.id}
                        className="flex items-center gap-1.5 rounded bg-[#1A1F2B] px-2 py-1.5 border border-white/5 min-w-0"
                      >
                        {pc.portraitUrl ? (
                          <img
                            src={pc.portraitUrl}
                            alt={pc.name}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover object-top ring-1 ring-[#D4A24C]/50 shrink-0"
                          />
                        ) : (
                          <div
                            className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-[#F3F4F6] shrink-0"
                            style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                          >
                            {getCharacterInitials(pc.name)}
                          </div>
                        )}
                        <div className="min-w-0 leading-tight">
                          <div className="text-[11px] font-semibold text-[#F3F4F6] truncate">{pc.name}</div>
                          <div className="text-[10px] text-[#9CA3AF] truncate tabular-nums">
                            L{pc.level} {pc.className}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Slot Primary Action Row */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                  {isLoaded ? (
                    <>
                      <button
                        type="button"
                        onClick={onGoToRoster}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/5 hover:bg-white/10 text-xs font-medium text-[#D1D5DB] cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5 text-[#D4A24C]" />
                        <span>Edit Party</span>
                      </button>
                      {slotActiveSession && (
                        <button
                          type="button"
                          disabled={!slotGate.valid}
                          onClick={() => onStartSession(slotActiveSession.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>
                            {hasInProgressSession
                              ? `Resume Session ${slotActiveSession.sessionNumber}`
                              : `Continue Session ${slotActiveSession.sessionNumber}`}
                          </span>
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="text-[11px] text-[#9CA3AF] truncate">
                        {slot.worldFlags.length} flags · {slot.roster.length} roster
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectCampaignSlot(slot.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-md bg-white/10 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#F3F4F6] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Load This Party</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {/* Dedicated "Start a New Party" Card right in the Save Slot Grid */}
          {!showNewSlotCreator && (
            <button
              type="button"
              onClick={() => setShowNewSlotCreator(true)}
              className="rounded-lg bg-[#11141B]/60 hover:bg-[#11141B] border border-dashed border-[#D4A24C]/45 hover:border-[#E5B85C] p-4 flex flex-col items-center justify-center text-center gap-2 min-h-[168px] transition-colors cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-full bg-[#D4A24C]/15 border border-[#D4A24C]/40 flex items-center justify-center text-[#E5B85C] group-hover:scale-105 transition-transform">
                <Plus className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <div className="font-display text-sm font-bold text-[#F3F4F6]">
                  Start a New Party
                </div>
                <p className="text-xs text-[#9CA3AF] max-w-[220px]">
                  Create a separate save slot with its own party members, treasury, and chronicle history.
                </p>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* ==================== SELECTED SAVE SLOT WORKSPACE ==================== */}
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#E5B85C] font-semibold">
              Active Save Slot · {campaign.arcTitle}
            </div>
            <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">
              {campaign.partyName || campaign.campaignTitle}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#B4BAC6] tabular-nums">
            <span>
              Treasury: <strong className="text-[#E5B85C]">{formatGpAmount(treasuryGp)}</strong>
            </span>
            <span>·</span>
            <span>
              Chronicles: <strong className="text-[#F3F4F6]">{campaign.completedSessions.length}</strong>
            </span>
            {pendingLevelCount > 0 && (
              <>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setLodgeTab('downtime')}
                  className="inline-flex items-center gap-1 text-[#62C38E] font-semibold hover:underline cursor-pointer"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  <span>{pendingLevelCount} Level-Up Ready</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Campaign Framework Sub-Navigation */}
        <nav
          aria-label="Grand Lodge Campaign Sections"
          className="flex items-center gap-1 border-b border-white/10 overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'desk', label: 'Expedition Desk', icon: <Compass className="w-3.5 h-3.5 shrink-0" /> },
              { id: 'roadmap', label: 'Arc Roadmap', icon: <Map className="w-3.5 h-3.5 shrink-0" /> },
              {
                id: 'downtime',
                label: pendingLevelCount > 0 ? `Downtime & Vault (${pendingLevelCount}↑)` : 'Downtime & Vault',
                icon: <Briefcase className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                id: 'chronicle',
                label: 'Chronicle & Saves',
                icon: <ScrollText className="w-3.5 h-3.5 shrink-0" />,
              },
            ] as Array<{ id: LodgeTab; label: string; icon: React.ReactNode }>
          ).map((tab) => {
            const active = lodgeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLodgeTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[40px] text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#D4A24C] text-[#E5B85C]'
                    : 'border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Tab 2: Multi-Act Campaign Arc Roadmap & Session Module Validator */}
        {lodgeTab === 'roadmap' && (
          <ArcRoadmapPanel
            campaign={campaign}
            activeParty={activeParty}
            onStartSession={onStartSession}
            onContinueToNextSession={onContinueToNextSession}
            onImportNextSession={(session) => {
              onImportNextSession(session);
              setSelectedSessionId(session.id);
            }}
          />
        )}

        {/* Tab 3: Between-Session Downtime, Level-Up Bench, Quartermaster & Party Vault */}
        {lodgeTab === 'downtime' && (
          <DowntimeVaultPanel
            campaign={campaign}
            activeParty={activeParty}
            onEarnIncome={onEarnIncome}
            onRecordDowntimeProject={onRecordDowntimeProject}
            onLevelUpCharacter={onLevelUpCharacter}
            onBuyLodgeSupply={onBuyLodgeSupply}
            onSellVaultItem={onSellVaultItem}
            onAssignVaultItem={onAssignVaultItem}
            onPackVaultConsumable={onPackVaultConsumable}
            onTransferRune={onTransferRune}
          />
        )}

        {/* Tab 4: Completed Chronicles, World Flags & Portable Save Backups */}
        {lodgeTab === 'chronicle' && (
          <ChronicleSavesPanel
            campaign={campaign}
            activeParty={activeParty}
            onRestoreCampaignBackup={onRestoreCampaignBackup}
          />
        )}

        {/* Tab 1: Expedition Desk (Active Session Launcher, Squad & Contacts) */}
        {lodgeTab === 'desk' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Left 7 Columns: Active Session Launcher + Squad + Handoff */}
            <div className="lg:col-span-7 space-y-3.5">
              {/* Session Selector & Enforced Level-Range Launch */}
              {activeSession && (
                <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/35 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-[#E5B85C] font-semibold tabular-nums">
                        Session {activeSession.sessionNumber} · {formatSessionLevelLabel(activeSession.levelRange)}
                      </div>
                      <h3 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6] mt-0.5">
                        {activeSession.title}
                      </h3>
                      <p className="text-xs text-[#9CA3AF]">
                        {activeSession.golarionRegion} · {activeSession.ventureCaptain}
                      </p>
                    </div>

                    {campaign.sessions.length > 1 && (
                      <select
                        value={activeSession.id}
                        onChange={(e) => setSelectedSessionId(e.target.value)}
                        className="px-2.5 py-1.5 min-h-[36px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                      >
                        {campaign.sessions.map((s) => (
                          <option key={s.id} value={s.id}>
                            Session {s.sessionNumber}: {s.title} ({formatSessionLevelLabel(s.levelRange, true)})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <p className="text-xs md:text-sm text-[#D1D5DB] leading-relaxed">
                    {activeSession.summary}
                  </p>

                  {/* Level-Range / 4-PC Validation Alert */}
                  {!gate.valid && (() => {
                    const syncableCount = activeParty.filter(
                      (pc) =>
                        gate.outOfRangeIds.includes(pc.id) &&
                        pc.pathbuilderBlueprint &&
                        activeSession.levelRange.min >= 1 &&
                        activeSession.levelRange.min <= pc.pathbuilderBlueprint.sourceLevel
                    ).length;
                    return (
                      <div className="rounded-lg bg-[#E26A66]/10 border border-[#E26A66]/40 p-2.5 space-y-1.5 text-xs text-[#E26A66]">
                        <div className="font-semibold flex items-center gap-1.5">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>Cannot Deploy Squad Yet</span>
                        </div>
                        {gate.reasons.map((r, i) => (
                          <div key={i}>• {r}</div>
                        ))}
                        {syncableCount > 0 && onSyncBlueprintsToLevel && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => onSyncBlueprintsToLevel(activeSession.levelRange.min)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer transition-colors"
                            >
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Auto-Sync {syncableCount === 1 ? 'Pathbuilder Hero' : `${syncableCount} Pathbuilder Heroes`} to Level {activeSession.levelRange.min}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Session Preparation: Token Readiness */}
                  {tokenStatus && (
                    <div className="rounded-lg bg-[#11141B] border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="text-[#F3F4F6] font-medium tabular-nums">
                        Session Art Tokens Ready:{' '}
                        <span
                          className={
                            tokenStatus.missingCount === 0
                              ? 'text-[#62C38E] font-semibold'
                              : 'text-[#E5B85C] font-semibold'
                          }
                        >
                          {tokenStatus.readyTokens}/{tokenStatus.totalTokens}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handlePrepareTokensClick}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/5 hover:bg-white/10 border border-[#D4A24C]/40 text-xs font-semibold text-[#E5B85C] whitespace-nowrap cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{tokenStatus.missingCount === 0 ? 'Verify Tokens' : 'Prepare Tokens'}</span>
                      </button>
                    </div>
                  )}

                  {tokenPrepNotice && (
                    <div className="text-xs text-[#62C38E] bg-[#62C38E]/10 border border-[#62C38E]/30 rounded-md px-3 py-1.5">
                      {tokenPrepNotice}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={onGoToRoster}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 text-xs font-medium text-[#E5B85C] cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Swap Squad ({activeParty.length}/4)</span>
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      {nextRoadmapSession &&
                        completedSessionNums.has(activeSession.sessionNumber) &&
                        nextRoadmapSession.sessionNumber > activeSession.sessionNumber && (
                          <button
                            type="button"
                            disabled={activeParty.length !== 4}
                            onClick={() => onContinueToNextSession(nextRoadmapSession.sessionNumber)}
                            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-md bg-[#62C38E] hover:bg-[#77D4A0] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <ArrowRight className="w-4 h-4" />
                            <span>
                              Continue to Session {nextRoadmapSession.sessionNumber} (No Upload)
                            </span>
                          </button>
                        )}
                      <button
                        type="button"
                        disabled={!gate.valid}
                        onClick={() => onStartSession(activeSession.id)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-4 h-4" />
                        <span>
                          {campaign.activeSessionId === activeSession.id
                            ? `Resume Session ${activeSession.sessionNumber}`
                            : completedSessionNums.has(activeSession.sessionNumber)
                            ? `Replay Session ${activeSession.sessionNumber}`
                            : `Begin Session ${activeSession.sessionNumber}`}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Direct Zero-Upload Next Session Banner when latest loaded chapter is completed */}
                  {nextRoadmapSession &&
                    !nextRoadmapSession.existingSession &&
                    completedSessionNums.has(activeSession.sessionNumber) && (
                      <div className="rounded-lg bg-[#62C38E]/10 border border-[#62C38E]/35 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-[#8FD9AE]">
                            Up Next: Session {nextRoadmapSession.sessionNumber} — {nextRoadmapSession.title} (Level {nextRoadmapSession.levelRange.min})
                          </div>
                          <p className="text-[#B4BAC6]">
                            Continue straight into the next chapter in-app without uploading JSON or Pathbuilder files.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={activeParty.length !== 4}
                          onClick={() => onContinueToNextSession(nextRoadmapSession.sessionNumber)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-md bg-[#62C38E] hover:bg-[#77D4A0] disabled:opacity-40 text-[#11141B] text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Start Session {nextRoadmapSession.sessionNumber}</span>
                        </button>
                      </div>
                    )}
                </section>
              )}

              {!activeSession && (
                <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/35 p-3.5 space-y-2">
                  <h3 className="font-display text-base font-bold text-[#F3F4F6]">No sessions loaded</h3>
                  <p className="text-xs text-[#B4BAC6]">This campaign has its own session library. Import a SessionModule JSON to begin.</p>
                  <button type="button" onClick={() => setLodgeTab('roadmap')} className="rounded-md bg-[#D4A24C] text-[#11141B] px-3 py-2 text-xs font-semibold">Open session importer</button>
                </section>
              )}

              {/* Active Party Details (Long-press to inspect full stats) */}
              <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm md:text-base font-bold text-[#F3F4F6]">
                    Deployed Squad ({activeParty.length}/4 Required)
                  </h3>
                  <span className="text-[11px] text-[#9CA3AF]">Long-press any hero to inspect</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {activeParty.map((pc) => {
                    const outOfRange = gate.outOfRangeIds.includes(pc.id);
                    return (
                      <div
                        key={pc.id}
                        {...longPressProps(() => buildCharacterInspect(pc))}
                        className={`rounded-lg p-2.5 border text-xs space-y-0.5 ${
                          outOfRange
                            ? 'bg-[#E26A66]/10 border-[#E26A66]/55'
                            : 'bg-[#11141B] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {pc.portraitUrl ? (
                            <img
                              src={pc.portraitUrl}
                              alt={pc.name}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover object-top ring-1 ring-[#D4A24C]/60 shrink-0 bg-[#1A1F2B]"
                            />
                          ) : (
                            <div
                              className="w-8 h-8 rounded-full flex items-center justify-center font-display font-bold text-[10px] text-[#F3F4F6] ring-1 ring-[#D4A24C]/60 shrink-0"
                              style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                            >
                              {getCharacterInitials(pc.name)}
                            </div>
                          )}
                          <span className="font-semibold text-[#F3F4F6] truncate">{pc.name}</span>
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] tabular-nums">
                          Lvl {pc.level} {pc.className}
                        </div>
                        <div
                          className={`text-[10px] ${
                            outOfRange ? 'text-[#E26A66] font-semibold' : 'text-[#62C38E]'
                          }`}
                        >
                          {outOfRange ? 'Outside Level Range' : `${pc.vision} · AC ${pc.ac}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Session Handoff & Module Import */}
              <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowHandoffSection((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {showHandoffSection ? (
                      <ChevronDown className="w-4 h-4 text-[#D4A24C] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#D4A24C] shrink-0" />
                    )}
                    <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#D4A24C]" />
                      <span>Session Handoff &amp; Party Export</span>
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#9CA3AF] shrink-0">
                    {showHandoffSection ? 'Collapse' : 'Expand'}
                  </span>
                </button>

                {showHandoffSection && (
                  <div className="space-y-3">
                    <p className="text-xs text-[#9CA3AF]">
                      Export this save slot’s squad or copy a complete Chronicle Handoff Packet between sessions.
                    </p>

                    <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/30 p-3 space-y-2">
                      <div className="text-xs font-semibold text-[#E5B85C]">
                        Export Created Party (Opening Session &amp; Portrait Art Prompts)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleCopyPartyExport}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-md bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] border border-[#D4A24C]/45 text-xs font-semibold text-[#E5B85C] whitespace-nowrap transition-colors cursor-pointer"
                        >
                          {copiedPartyExport ? (
                            <Check className="w-3.5 h-3.5 text-[#62C38E]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedPartyExport ? 'Party Dossier Copied!' : 'Copy Party Dossier'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadPartyMd}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-[#F3F4F6] whitespace-nowrap cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#D4A24C]" />
                          <span>Download .md</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadPartyJson}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-[#B4BAC6] whitespace-nowrap cursor-pointer"
                        >
                          <FileJson className="w-3.5 h-3.5 text-[#9CA3AF]" />
                          <span>Download .json</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handleCopyHandoff}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-md bg-[#11141B] hover:bg-white/5 border border-[#D4A24C]/40 text-xs md:text-sm font-semibold text-[#E5B85C] cursor-pointer"
                      >
                        {copiedPacket ? <Check className="w-4 h-4 text-[#62C38E]" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedPacket ? 'Copied to Clipboard!' : 'Export Chat Handoff Packet'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowImportSession((v) => !v)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-md bg-[#11141B] hover:bg-white/5 border border-white/15 text-xs md:text-sm font-semibold text-[#F3F4F6] cursor-pointer"
                      >
                        <FileJson className="w-4 h-4 text-[#D4A24C]" />
                        <span>{showImportSession ? 'Close Session Import' : 'Import Next Session JSON'}</span>
                      </button>
                    </div>

                    {showImportSession && (
                      <div className="rounded-lg bg-[#11141B] border border-white/15 p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F3F4F6]">
                            Paste or Upload Next Session JSON
                          </span>
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-white/5 text-xs text-[#E5B85C] cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload .json</span>
                            <input
                              type="file"
                              accept=".json,application/json"
                              onChange={handleFileImport}
                              className="hidden"
                            />
                          </label>
                        </div>
                        <textarea
                          rows={5}
                          value={sessionJsonText}
                          onChange={(e) => setSessionJsonText(e.target.value)}
                          placeholder="Paste the SessionModule JSON authored in chat here..."
                          className="w-full px-3 py-2 rounded bg-[#1A1F2B] border border-white/15 text-xs font-mono text-[#F3F4F6]"
                        />
                        {importError && <div className="text-xs text-[#E26A66]">{importError}</div>}
                        {importPreview ? (
                          <div className="rounded bg-[#1F2636] border border-[#62C38E]/40 p-3 space-y-2 text-xs">
                            <div className="font-semibold text-[#62C38E]">
                              Validated: Session {importPreview.sessionNumber} — {importPreview.title} (
                              {formatSessionLevelLabel(importPreview.levelRange)})
                            </div>
                            <p className="text-[#B4BAC6]">{importPreview.summary}</p>
                            <button
                              type="button"
                              onClick={handleConfirmImport}
                              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded bg-[#62C38E] text-[#11141B] font-semibold cursor-pointer"
                            >
                              <span>Add Session to Campaign</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={handlePreviewSessionImport}
                            className="px-4 py-2 min-h-[40px] rounded bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                          >
                            Validate &amp; Preview Session
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* Right 5 Columns: Uncovered Clues, Faction Reputation & NPC Memory */}
            <div className="lg:col-span-5 space-y-3.5">
              {/* Uncovered Clues & Field Notes */}
              <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowLedgerSection((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                    {showLedgerSection ? (
                      <ChevronDown className="w-4 h-4 text-[#D4A24C]" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#D4A24C]" />
                    )}
                    <BookOpen className="w-4 h-4 text-[#D4A24C]" />
                    <span>Uncovered Clues &amp; Field Notes</span>
                  </h3>
                  <span className="text-[11px] text-[#9CA3AF] tabular-nums">{discoveredClues.length}</span>
                </button>
                {showLedgerSection && (
                  <div className="space-y-1.5">
                    {discoveredClues.length === 0 ? (
                      <p className="text-xs text-[#9CA3AF] leading-relaxed">
                        Clues and curiosities uncovered during this party’s expeditions will be recorded here.
                      </p>
                    ) : (
                      discoveredClues.map((seed) => (
                        <div
                          key={seed.id}
                          {...longPressProps(() => ({
                            title: seed.title,
                            subtitle: `Foreshadowing Clue · Session ${seed.originSession}`,
                            badge: seed.status === 'paidOff' ? 'Resolved' : 'Active',
                            accent: 'green',
                            sections: [{ heading: 'Field Note', body: seed.hintText }],
                          }))}
                          className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#F3F4F6]">{seed.title}</span>
                            <span className="text-[#62C38E] font-medium">S{seed.originSession}</span>
                          </div>
                          <p className="text-[#9CA3AF] leading-snug">{seed.hintText}</p>
                        </div>
                      ))
                    )}
                    {hiddenClues.length > 0 && (
                      <DmOnly label="DM · Unfound Clues">
                        <div className="space-y-1">
                          {hiddenClues.map((seed) => (
                            <div key={seed.id} className="leading-snug">
                              <span className="font-semibold">{seed.title}</span>{' '}
                              <span className="text-[11px]">
                                (S{seed.originSession} · {seed.status === 'missed' ? 'Missed' : 'Not yet noticed'}
                                {seed.triggerFlag ? ` · trigger: ${seed.triggerFlag}` : ''})
                              </span>
                              <div>{seed.hintText}</div>
                            </div>
                          ))}
                        </div>
                      </DmOnly>
                    )}
                  </div>
                )}
              </section>

              {/* Pathfinder Society Faction Standings */}
              <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowFactionsSection((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                    {showFactionsSection ? (
                      <ChevronDown className="w-4 h-4 text-[#D4A24C]" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#D4A24C]" />
                    )}
                    <Compass className="w-4 h-4 text-[#D4A24C]" />
                    <span>Pathfinder Society Factions</span>
                  </h3>
                  <span className="text-[11px] text-[#9CA3AF]">{showFactionsSection ? 'Hide' : 'Show'}</span>
                </button>
                {showFactionsSection && (
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {Object.entries(campaign.factionReputation).map(([faction, rep]) => (
                      <div
                        key={faction}
                        {...longPressProps(() => ({
                          title: faction,
                          subtitle: 'Pathfinder Society Faction',
                          badge: `${rep} Rep`,
                          accent: 'gold',
                          stats: [
                            { label: 'Reputation', value: `${rep}` },
                            {
                              label: 'Standing',
                              value:
                                rep >= 30
                                  ? 'Admired'
                                  : rep >= 15
                                  ? 'Liked'
                                  : rep >= 5
                                  ? 'Recognized'
                                  : 'Initiate',
                            },
                          ],
                          sections: [
                            {
                              heading: 'Faction Standing',
                              body: 'Earned by completing faction-aligned objectives and session debriefs across Absalom and Golarion.',
                            },
                          ],
                        }))}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-[#11141B] border border-white/5"
                      >
                        <span className="text-[#D1D5DB] truncate">{faction}</span>
                        <span className="font-mono font-bold text-[#E5B85C] tabular-nums">{rep}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Golarion Contacts Memory */}
              <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowContactsSection((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                    {showContactsSection ? (
                      <ChevronDown className="w-4 h-4 text-[#D4A24C]" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#D4A24C]" />
                    )}
                    <span>Golarion Contacts</span>
                  </h3>
                  <span className="text-[11px] text-[#9CA3AF] tabular-nums">{campaign.knownNpcs.length}</span>
                </button>
                {showContactsSection && (
                  <div className="space-y-1.5">
                    {campaign.knownNpcs.map((npc) => {
                      const npcSrc =
                        npc.portraitUrl ||
                        NPC_PORTRAITS[npc.id] ||
                        NPC_PORTRAITS[npc.name.toLowerCase()] ||
                        null;
                      return (
                        <div
                          key={npc.id}
                          {...longPressProps(() => ({
                            title: npc.name,
                            subtitle: `${npc.role} · ${npc.faction}`,
                            badge: npc.attitude,
                            accent: 'gold',
                            stats: [
                              { label: 'Attitude', value: npc.attitude },
                              { label: 'Faction', value: npc.faction },
                            ],
                            sections: [{ heading: 'Dossier', body: npc.summary }],
                          }))}
                          className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 text-xs flex items-start gap-2.5"
                        >
                          {npcSrc ? (
                            <img
                              src={npcSrc}
                              alt={npc.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full object-cover object-top ring-1 ring-[#D4A24C]/55 shrink-0 bg-[#1A1F2B]"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs text-[#F3F4F6] bg-[#2A3347] ring-1 ring-[#D4A24C]/55 shrink-0">
                              {getCharacterInitials(npc.name)}
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#F3F4F6] truncate">{npc.name}</span>
                              <span className="text-[#E5B85C] shrink-0">{npc.attitude}</span>
                            </div>
                            <div className="text-[11px] text-[#9CA3AF]">
                              {npc.role} · {npc.faction}
                            </div>
                            <p className="text-[#B4BAC6] leading-snug">{npc.summary}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
