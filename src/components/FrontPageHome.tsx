import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpCircle,
  BookOpen,
  HardDriveUpload,
  Play,
  Plus,
  Settings,
  Sparkles,
  Swords,
  UserPlus,
  Users,
} from 'lucide-react';
import { ASSET_IMAGES } from '../data/initialCampaign';
import { listAuthoredCampaignDefinitions } from '../data/campaigns/definitions';
import { formatGpAmount } from '../lib/campaignEngine';
import { canSyncCampaignBlueprint } from '../lib/campaigns/sessionLaunch';
import { campaignLevelReady } from '../lib/campaigns/milestoneAdvancement';
import {
  getAdventurePathModule,
  resolveAdventurePathTheme,
} from '../lib/campaigns/apFramework/registry';
import { formatSessionLevelLabel } from '../lib/pf2eRules';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { CampaignHubLibrary } from './CampaignHubLibrary';
import { DeviceBackup, type DeviceBackupControls } from './DeviceBackup';
import { buildCharacterInspect } from './InspectOverlay';
import { ResolvedArtImg } from './ResolvedArtImg';
import { Sheet } from './Sheet';
import type { CampaignHubViewContext, LodgeTab } from './CampaignHub';

interface FrontPageHomeProps {
  readonly context: CampaignHubViewContext;
  readonly backup: DeviceBackupControls;
  readonly onOpenHub: (initialTab?: LodgeTab) => void;
  readonly onOpenImport?: () => void;
  readonly onOpenArena?: () => void;
  readonly onOpenLiveDm?: () => void;
}

function accentForCampaign(definitionId?: string): {
  readonly bar: string;
  readonly text: string;
  readonly hubLabel: string;
  readonly prepLabel: string;
} {
  if (definitionId === 'canopy-of-a-thousand-voices') {
    return {
      bar: 'bg-[#40B584]',
      text: 'text-[#40B584]',
      hubLabel: 'Magaambya Hub',
      prepLabel: 'Campus & Term',
    };
  }
  if (definitionId === 'ashes-of-the-whispering-tyrant') {
    return {
      bar: 'bg-[#D97757]',
      text: 'text-[#E5987B]',
      hubLabel: 'Bastion Hub',
      prepLabel: 'Watch-Table',
    };
  }
  return {
    bar: 'bg-[#D4A24C]',
    text: 'text-[#E5B85C]',
    hubLabel: 'Open Lodge Hub',
    prepLabel: 'Downtime & Vault',
  };
}

/**
 * Mobile-first (Galaxy S25 360×780 CSS px) & desktop-responsive front page.
 * Keeps the daily loop above the fold: 1-tap Resume, party portraits, quick
 * Hub/Prep access, and a horizontal snap-scroll shelf of all campaigns.
 */
export function FrontPageHome({
  context,
  backup,
  onOpenHub,
  onOpenImport,
  onOpenArena,
  onOpenLiveDm,
}: FrontPageHomeProps) {
  const {
    campaign,
    allCampaigns,
    activeParty,
    activeSession,
    gate,
    treasuryGp,
    pendingLevelCount,
    completedSessionNums,
    nextRoadmapSession,
    longPressProps,
    onStartSession,
    onContinueToNextSession,
    onGoToRoster,
    onSelectCampaignSlot,
    onSyncBlueprintsToLevel,
    openNewPlaythrough,
    quickRestoreError,
    quickRestoreNotice,
    handleQuickRestoreBackup,
    showNewSlotCreator,
    setShowNewSlotCreator,
  } = context;

  const [showUtilities, setShowUtilities] = useState(false);

  const activeTheme = resolveAdventurePathTheme(campaign.campaignDefinitionId);
  const bannerUrl = activeTheme?.bannerImageUrl ?? ASSET_IMAGES.grandLodgeHero;
  const accent = accentForCampaign(campaign.campaignDefinitionId);

  // Determine the single primary daily action (mirrors CampaignHubNextSession gating).
  const running = campaign.sessions.find((s) => s.id === campaign.activeSessionId);
  const sessionNum = activeSession?.sessionNumber ?? 1;
  const needed = activeSession?.levelRange.min ?? 1;
  const resuming = Boolean(activeSession && running?.id === activeSession.id);
  const completed = Boolean(activeSession && completedSessionNums.has(sessionNum));
  const next =
    completed && nextRoadmapSession && nextRoadmapSession.sessionNumber > sessionNum
      ? nextRoadmapSession
      : null;
  const behind = activeParty.filter(
    (pc) => gate.outOfRangeIds.includes(pc.id) && pc.level < needed,
  );
  const levelFirst = !running && !completed && behind.length > 0 && pendingLevelCount > 0;
  const missing = Math.max(0, 4 - activeParty.length);
  const syncable =
    running || completed
      ? 0
      : behind.filter((pc) => canSyncCampaignBlueprint(campaign, pc, needed)).length;
  const liveDm = getAdventurePathModule(campaign.campaignDefinitionId)?.customModes?.some((m) => m.id === 'live-dm') && onOpenLiveDm;
  const problems = liveDm || running || completed || levelFirst || missing ? [] : gate.reasons;

  const primaryAction = liveDm
    ? missing > 0
      ? { label: `Choose Party (${activeParty.length}/4)`, icon: <Users className="w-5 h-5" />, onClick: onGoToRoster, disabled: false }
      : { label: 'Play with the Live DM', icon: <Play className="w-5 h-5 fill-current" />, onClick: liveDm, disabled: false }
    : !activeSession
    ? {
        label: `Open ${accent.hubLabel}`,
        icon: <BookOpen className="w-5 h-5" />,
        onClick: () => onOpenHub('roadmap'),
        disabled: false,
      }
    : resuming
      ? {
          label: `Resume Session ${sessionNum}`,
          icon: <Play className="w-5 h-5 fill-current" />,
          onClick: () => onStartSession(activeSession.id),
          disabled: false,
        }
      : running
        ? {
            label: `Resume Session ${running.sessionNumber}`,
            icon: <Play className="w-5 h-5 fill-current" />,
            onClick: () => onStartSession(running.id),
            disabled: false,
          }
        : next
          ? {
              label: `Continue to Session ${next.sessionNumber}`,
              icon: <ArrowRight className="w-5 h-5" />,
              onClick: () => onContinueToNextSession(next.sessionNumber),
              disabled: missing > 0,
            }
          : missing > 0
            ? {
                label: `Choose Party (${activeParty.length}/4)`,
                icon: <Users className="w-5 h-5" />,
                onClick: onGoToRoster,
                disabled: false,
              }
            : levelFirst
              ? {
                  label: `Level Up ${pendingLevelCount} ${pendingLevelCount === 1 ? 'Hero' : 'Heroes'}`,
                  icon: <ArrowUpCircle className="w-5 h-5" />,
                  onClick: () => onOpenHub('downtime'),
                  disabled: false,
                }
              : {
                  label: completed ? `Completed Session ${sessionNum}` : `Begin Session ${sessionNum}`,
                  icon: <Play className="w-5 h-5 fill-current" />,
                  onClick: () => onStartSession(activeSession.id),
                  disabled: completed || !gate.valid,
                };

  const otherSlots = allCampaigns.filter((c) => c.id !== campaign.id);
  const startedDefIds = new Set(allCampaigns.map((c) => c.campaignDefinitionId));
  const unstartedBuiltInAps = listAuthoredCampaignDefinitions().filter(
    (def) => def.id !== 'custom-campaign' && !startedDefIds.has(def.id),
  );

  const eyebrow = activeSession
    ? `${resuming ? 'IN PROGRESS' : completed ? 'COMPLETED' : 'UP NEXT'} · SESSION ${sessionNum} · ${formatSessionLevelLabel(activeSession.levelRange).toUpperCase()}`
    : `${campaign.campaignTitle.toUpperCase()}`;

  const libraryForSheet: CampaignHubViewContext = {
    ...context,
    onSelectCampaignSlot: (id) => {
      onSelectCampaignSlot(id);
      setShowUtilities(false);
    },
    handleCreateSlotSubmit: () => {
      context.handleCreateSlotSubmit();
      setShowUtilities(false);
    },
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Primary Continue Playing Hero Card — sized to fit cleanly above the fold on Galaxy S25 (360×780) */}
      <section className="relative rounded-2xl overflow-hidden border border-[#D4A24C]/35 bg-[#1A1F2B] shadow-lg shadow-black/30">
        {/* Compact Atmospheric Banner */}
        <div className="relative h-24 sm:h-32 md:h-44 overflow-hidden">
          <ResolvedArtImg
            src={bannerUrl}
            alt=""
            className="w-full h-full object-cover object-center opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/55 to-[#11141B]/30" />
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowUtilities(true)}
              aria-label="Backups, saves & utilities"
              className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg border border-white/15 bg-[#11141B]/75 hover:bg-[#11141B] text-[11px] font-semibold text-[#D1D5DB] hover:text-[#F3F4F6] backdrop-blur-sm cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-[#D4A24C]" />
              <span className="hidden sm:inline">Backups &amp; Manage</span>
            </button>
          </div>
        </div>

        {/* Hero Body */}
        <div className="-mt-7 relative px-3.5 pb-3.5 md:px-6 md:pb-6 space-y-3 md:space-y-4 md:text-center">
          <div className="space-y-0.5">
            <p className={`text-[10px] sm:text-[11px] font-bold tracking-wider uppercase tabular-nums ${accent.text}`}>
              {eyebrow}
            </p>
            <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-bold leading-tight text-[#F3F4F6] truncate">
              {campaign.partyName && campaign.partyName !== campaign.campaignTitle
                ? campaign.campaignTitle
                : campaign.campaignTitle}
            </h1>
            <p className="text-xs text-[#B4BAC6] truncate tabular-nums">
              {activeSession ? activeSession.title : campaign.arcTitle} · {activeParty.length}{' '}
              {activeParty.length === 1 ? 'Hero' : 'Heroes'} · {formatGpAmount(treasuryGp)}
            </p>
          </div>

          {/* 4-Across Party Portraits (compact for 360px Galaxy S25 width) */}
          {activeParty.length > 0 && (
            <div className="grid grid-cols-4 gap-1.5 md:max-w-md md:mx-auto">
              {activeParty.slice(0, 4).map((pc) => {
                const readyToLevel = campaignLevelReady(campaign, pc);
                const outside = gate.outOfRangeIds.includes(pc.id) && !completed;
                return (
                  <button
                    key={pc.id}
                    type="button"
                    onClick={onGoToRoster}
                    {...longPressProps(() => buildCharacterInspect(pc))}
                    className={`min-w-0 rounded-xl border px-1 py-1.5 text-center transition-colors cursor-pointer ${
                      outside
                        ? 'border-amber-400/50 bg-amber-400/10'
                        : 'border-white/10 bg-[#11141B]/80 hover:border-[#D4A24C]/50'
                    }`}
                  >
                    <div className="relative w-10 h-10 md:w-12 md:h-12 mx-auto">
                      {pc.portraitUrl ? (
                        <img
                          src={pc.portraitUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover object-top ring-1 ring-[#D4A24C]/65 bg-[#1A1F2B]"
                        />
                      ) : (
                        <span
                          className="w-full h-full rounded-full grid place-items-center text-xs font-bold text-[#F3F4F6] ring-1 ring-[#D4A24C]/65"
                          style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                        >
                          {getCharacterInitials(pc.name)}
                        </span>
                      )}
                      <span
                        className={`absolute -bottom-1 -right-1 px-1 py-0.2 rounded-full text-[9px] font-bold tabular-nums border ${
                          readyToLevel
                            ? 'bg-amber-400 text-[#11141B] border-amber-200'
                            : 'bg-[#11141B] text-[#E5B85C] border-[#D4A24C]/60'
                        }`}
                      >
                        L{pc.level}
                        {readyToLevel ? '↑' : ''}
                      </span>
                    </div>
                    <span className="block mt-1.5 truncate text-[11px] font-semibold text-[#F3F4F6]">
                      {pc.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {problems.length > 0 && (
            <div
              role="alert"
              className="rounded-lg bg-[#E26A66]/10 border border-[#E26A66]/40 p-2 text-xs text-[#F0A09D] flex gap-2 text-left md:max-w-lg md:mx-auto"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                {problems.map((reason) => (
                  <p key={reason}>{reason}</p>
                ))}
              </div>
            </div>
          )}

          {/* Primary Thumb CTA + Two Compact Secondary Buttons */}
          <div className="space-y-2 md:max-w-lg md:mx-auto">
            <button
              type="button"
              disabled={primaryAction.disabled}
              onClick={primaryAction.onClick}
              className="w-full min-h-[50px] px-4 rounded-xl bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-base font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-md shadow-[#D4A24C]/15"
            >
              {primaryAction.icon}
              <span className="truncate">{primaryAction.label}</span>
            </button>

            {syncable > 0 && onSyncBlueprintsToLevel && (
              <button
                type="button"
                onClick={() => onSyncBlueprintsToLevel(needed)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4A24C]/50 bg-[#D4A24C]/10 text-xs font-semibold text-[#E5B85C] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  Follow Pathbuilder to L{needed} ({syncable})
                </span>
              </button>
            )}

            <nav aria-label="Campaign Front Page" className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenHub('desk')}
                className="min-h-[44px] px-2.5 rounded-xl border border-white/15 bg-[#11141B]/75 hover:border-[#D4A24C]/60 text-xs sm:text-sm font-semibold text-[#F3F4F6] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="truncate">{accent.hubLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenHub('downtime')}
                className={`min-h-[44px] px-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  pendingLevelCount > 0
                    ? 'border-amber-400/60 bg-amber-400/15 text-amber-200 hover:bg-amber-400/20'
                    : 'border-white/15 bg-[#11141B]/75 hover:border-[#D4A24C]/60 text-[#D1D5DB]'
                }`}
              >
                <span className="truncate">
                  {pendingLevelCount > 0 ? `${accent.prepLabel} (${pendingLevelCount}↑)` : accent.prepLabel}
                </span>
              </button>
            </nav>
          </div>
        </div>
      </section>

      {/* Your Campaigns — Horizontal Snap-Scroll Strip on Galaxy S25 (360px), 3-Col Grid on Desktop */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-base md:text-lg font-bold text-[#F3F4F6]">
            Your Campaigns
          </h2>
          <button
            type="button"
            onClick={() => {
              setShowUtilities(true);
              setShowNewSlotCreator(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-lg text-xs font-semibold text-[#E5B85C] hover:bg-[#D4A24C]/10 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1 -mx-2.5 px-2.5 md:mx-0 md:px-0 md:grid md:grid-cols-3 md:gap-3 md:overflow-visible">
          {otherSlots.map((slot) => {
            const slotTheme = resolveAdventurePathTheme(slot.campaignDefinitionId);
            const slotBanner = slotTheme?.bannerImageUrl ?? ASSET_IMAGES.grandLodgeHero;
            const slotAccent = accentForCampaign(slot.campaignDefinitionId);
            const slotParty = slot.roster.filter((c) => slot.activePartyIds.includes(c.id));
            const avgLvl =
              slotParty.length > 0
                ? Math.round(slotParty.reduce((s, p) => s + p.level, 0) / slotParty.length)
                : 1;
            const slotNext =
              slot.sessions.find((s) => s.id === slot.activeSessionId) ??
              slot.sessions.find(
                (s) => !slot.completedSessions.some((c) => c.sessionNumber === s.sessionNumber),
              );

            return (
              <button
                key={slot.id}
                type="button"
                onClick={() => onSelectCampaignSlot(slot.id)}
                className="w-[248px] md:w-auto shrink-0 snap-start text-left rounded-xl overflow-hidden border border-white/10 bg-[#1A1F2B] hover:border-[#D4A24C]/60 transition-colors cursor-pointer flex flex-col"
              >
                <div className="relative h-14 md:h-20 w-full overflow-hidden">
                  <ResolvedArtImg
                    src={slotBanner}
                    alt=""
                    className="w-full h-full object-cover opacity-75"
                  />
                  <div className={`absolute top-0 inset-x-0 h-1 ${slotAccent.bar}`} />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/35 to-transparent" />
                </div>
                <div className="p-3 pt-1.5 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="font-display text-sm font-bold text-[#F3F4F6] truncate">
                      {slot.campaignTitle}
                    </div>
                    <div className={`text-[11px] font-medium truncate ${slotAccent.text}`}>
                      {slot.partyName && slot.partyName !== slot.campaignTitle
                        ? slot.partyName
                        : slot.lodgeName}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#9CA3AF] pt-1 border-t border-white/5 tabular-nums">
                    <span className="truncate">
                      {slotNext ? `Ch. ${slotNext.sessionNumber}` : `${slot.completedSessions.length} done`} · L{avgLvl}
                    </span>
                    <span className="shrink-0">{slotParty.length} Heroes</span>
                  </div>
                </div>
              </button>
            );
          })}

          {/* Unstarted Built-In Adventure Paths (1-tap launch into New Playthrough creator) */}
          {unstartedBuiltInAps.map((def) => {
            const apMod = getAdventurePathModule(def.id);
            const apBanner =
              resolveAdventurePathTheme(def.id)?.bannerImageUrl ?? ASSET_IMAGES.grandLodgeHero;
            const apAccent = accentForCampaign(def.id);
            return (
              <button
                key={def.id}
                type="button"
                onClick={() => {
                  openNewPlaythrough(def.id);
                  setShowUtilities(true);
                }}
                className="w-[248px] md:w-auto shrink-0 snap-start text-left rounded-xl overflow-hidden border border-white/10 bg-[#1A1F2B] hover:border-[#D4A24C]/60 transition-colors cursor-pointer flex flex-col"
              >
                <div className="relative h-14 md:h-20 w-full overflow-hidden">
                  <ResolvedArtImg
                    src={apBanner}
                    alt=""
                    className="w-full h-full object-cover opacity-70"
                  />
                  <div className={`absolute top-0 inset-x-0 h-1 ${apAccent.bar}`} />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/35 to-transparent" />
                </div>
                <div className="p-3 pt-1.5 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="font-display text-sm font-bold text-[#F3F4F6] truncate">
                      {apMod?.title ?? def.title}
                    </div>
                    <div className={`text-[11px] font-medium truncate ${apAccent.text}`}>
                      {apMod?.hubName ?? 'Adventure Path'}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#9CA3AF] pt-1 border-t border-white/5">
                    <span>Levels {apMod ? `${apMod.levelRange.min}–${apMod.levelRange.max}` : '1–20'}</span>
                    <span className="font-semibold text-[#E5B85C]">+ Start</span>
                  </div>
                </div>
              </button>
            );
          })}

          {/* Dashed + Start New Campaign Tile */}
          <button
            type="button"
            onClick={() => {
              setShowUtilities(true);
              setShowNewSlotCreator(true);
            }}
            className="w-[180px] md:w-auto shrink-0 snap-start rounded-xl border border-dashed border-white/20 bg-[#1A1F2B]/40 hover:border-[#D4A24C]/60 hover:bg-[#1A1F2B]/70 p-4 flex flex-col items-center justify-center text-center gap-1.5 min-h-[122px] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#E5B85C]">
              <Plus className="w-4 h-4" />
              Start New
            </span>
            <span className="text-[11px] text-[#9CA3AF]">New party or custom AP</span>
          </button>
        </div>
      </section>

      {/* Quiet Quick-Actions Footer Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 pt-1">
        {onOpenArena && (
          <button
            type="button"
            onClick={onOpenArena}
            className="hidden md:inline-flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#1A1F2B]/60 hover:border-white/25 text-xs font-medium text-[#D1D5DB] hover:text-[#F3F4F6] cursor-pointer"
          >
            <Swords className="w-3.5 h-3.5 text-[#D4A24C]" />
            <span>Flip-Mat Arena</span>
          </button>
        )}
        {onOpenImport && (
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#1A1F2B]/60 hover:border-white/25 text-xs font-medium text-[#D1D5DB] hover:text-[#F3F4F6] cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#D4A24C]" />
            <span>Import / Build Hero</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowUtilities(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#1A1F2B]/60 hover:border-white/25 text-xs font-medium text-[#D1D5DB] hover:text-[#F3F4F6] cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5 text-[#D4A24C]" />
          <span>Backups &amp; Saves ({allCampaigns.length})</span>
        </button>
      </div>

      {/* Utilities, Playthrough Manager & Backups Sheet */}
      {(showUtilities || showNewSlotCreator) && (
        <Sheet
          wide
          title={`Playthroughs & Backups (${allCampaigns.length})`}
          onClose={() => {
            setShowUtilities(false);
            setShowNewSlotCreator(false);
          }}
        >
          {quickRestoreNotice && (
            <p
              role="status"
              className="rounded-lg bg-[#62C38E]/10 border border-[#62C38E]/35 px-3 py-2 text-xs text-[#62C38E]"
            >
              {quickRestoreNotice}
            </p>
          )}
          {quickRestoreError && (
            <p
              role="alert"
              className="rounded-lg bg-[#E26A66]/10 border border-[#E26A66]/35 px-3 py-2 text-xs text-[#E26A66]"
            >
              {quickRestoreError}
            </p>
          )}
          <CampaignHubLibrary context={libraryForSheet} />
          <section className="space-y-2 pt-2 border-t border-white/10">
            <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Device Backups</h3>
            <DeviceBackup backup={backup} />
            <label className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#F3F4F6] cursor-pointer">
              <HardDriveUpload className="w-4 h-4 text-[#D4A24C]" />
              Load one campaign’s backup
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleQuickRestoreBackup}
                className="hidden"
              />
            </label>
          </section>
        </Sheet>
      )}
    </div>
  );
}
