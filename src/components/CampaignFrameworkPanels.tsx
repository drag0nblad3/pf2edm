import { DOWNTIME_PROJECTS, DowntimeProject, getDowntimeBudget } from '../lib/campaignDowntime';
import { EquipmentCompendiumPanel } from './EquipmentCompendiumPanel';
import { BestiaryPanel } from './BestiaryPanel';
import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpCircle,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Coins,
  Copy,
  Download,
  FileJson,
  Flag,
  Hammer,
  HardDriveDownload,
  HardDriveUpload,
  Lock,
  MapPin,
  Package,
  Play,
  ScrollText,
  ShoppingBag,
  Sparkles,
  Upload,
} from 'lucide-react';
import { DM_DIM_CLASS, DmTag, useDmMode } from '../lib/dmMode';
import { isChoiceFlag } from '../lib/storyChoices';
import { ChoiceChronicle } from './ChoiceChronicle';
import {
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
  SessionModule,
  SessionValidationReport,
  SkillKey,
} from '../types/pf2e';
import { describeWorldFlag, STARSTONE_ECHOES_ROADMAP } from '../data/campaignFramework';
import { ABSALOM_OUTFITTER_CATALOG, OutfitterSupplyItem } from '../data/outfitterCatalog';
import {
  buildCampaignBackupJson,
  EarnIncomeResult,
  formatGpAmount,
  parseCampaignBackupJson,
  previewPf2eLevelUp,
  validateSessionModule,
} from '../lib/campaignEngine';
import {
  buildChatHandoffPacket,
  buildOpeningPartyExportPacket,
  buildPartyJsonExport,
  downloadTextFile,
  parseImportedSessionJson,
} from '../lib/handoffPacket';
import { formatMod, formatSessionLevelLabel, validatePartyForSession } from '../lib/pf2eRules';
import { CHAPTER_BATTLEMAP_PREVIEWS } from '../data/tokenAssets';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect, buildConsumableInspect, useInspect } from './InspectOverlay';
import {
  detectVaultFundamentalRunes,
  formatWeaponNameWithRunes,
  FUNDAMENTAL_RUNE_SPECS,
  FundamentalRuneKind,
  getArmorPotencyTier,
  getArmorResilientTier,
  getWeaponPotencyTier,
  getWeaponStrikingTier,
  RuneTransferRequest,
  RuneTransferResult,
} from '../lib/runeTransfer';

/* =========================================================================
   1. ARC ROADMAP & SESSION MODULE IMPORTER / GRAPH VALIDATOR
   ========================================================================= */

interface ArcRoadmapPanelProps {
  campaign: CampaignState;
  activeParty: CharacterSheet[];
  onStartSession: (sessionId: string) => void;
  onContinueToNextSession: (targetSessionNumber?: number) => void;
  onImportNextSession: (session: SessionModule) => void;
}

export const ArcRoadmapPanel: React.FC<ArcRoadmapPanelProps> = ({
  campaign,
  activeParty,
  onStartSession,
  onContinueToNextSession,
  onImportNextSession,
}) => {
  const { longPressProps } = useInspect();
  const { dmMode } = useDmMode();
  const [showImporter, setShowImporter] = useState(false);
  const [targetChapterHint, setTargetChapterHint] = useState<string | null>(null);
  const [sessionJsonText, setSessionJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<{
    session: SessionModule;
    report: SessionValidationReport;
  } | null>(null);

  const [chapterFilter, setChapterFilter] = useState<'all' | 'main' | 'side'>('all');
  const [expandedActs, setExpandedActs] = useState<Record<number, boolean>>(() => ({
    1: true,
    2: true,
    [campaign.currentAct]: true,
  }));

  const arc = campaign.campaignArc && campaign.campaignArc.length > 0
    ? campaign.campaignArc
    : STARSTONE_ECHOES_ROADMAP;

  const completedSessionNums = new Set(campaign.completedSessions.map((c) => c.sessionNumber));

  // Future content plans stay behind the DM screen: players only see chapters that have a
  // playable session loaded (or were already completed). DM Mode reveals the full outline, dimmed.
  const findLinkedSession = (ch: (typeof arc)[number]['chapters'][number]) =>
    campaign.sessions.find((s) => s.id === ch.linkedSessionId || s.sessionNumber === ch.sessionNumber);
  const isChapterUnlocked = (ch: (typeof arc)[number]['chapters'][number]) =>
    Boolean(findLinkedSession(ch)) || completedSessionNums.has(ch.sessionNumber);
  const countedArc = dmMode
    ? arc
    : arc.map((a) => ({ ...a, chapters: a.chapters.filter(isChapterUnlocked) }));

  const totalChapters = countedArc.reduce((sum, a) => sum + a.chapters.length, 0);
  const mainChapterCount = countedArc.reduce(
    (sum, a) => sum + a.chapters.filter((ch) => ch.chapterKind !== 'side').length,
    0
  );
  const sideStoryCount = totalChapters - mainChapterCount;
  const allExpanded = arc.every((a) => expandedActs[a.actNumber]);

  const toggleActExpanded = (actNumber: number) => {
    setExpandedActs((prev) => ({ ...prev, [actNumber]: !prev[actNumber] }));
  };

  const toggleAllActs = () => {
    const nextVal = !allExpanded;
    const nextMap: Record<number, boolean> = {};
    for (const a of arc) nextMap[a.actNumber] = nextVal;
    setExpandedActs(nextMap);
  };

  const avgLevel =
    activeParty.length > 0
      ? (activeParty.reduce((s, p) => s + p.level, 0) / activeParty.length).toFixed(1)
      : '2.0';

  const mappedSessionNumbers = new Set(
    arc.flatMap((a) => a.chapters.map((ch) => ch.sessionNumber))
  );
  const customExtraSessions = campaign.sessions.filter(
    (s) => !mappedSessionNumbers.has(s.sessionNumber)
  );

  const handleValidateSession = () => {
    setImportError(null);
    try {
      const parsed = parseImportedSessionJson(sessionJsonText);
      const report = validateSessionModule(parsed);
      setImportPreview({ session: parsed, report });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid Session JSON.');
      setImportPreview(null);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSessionJsonText(String(reader.result ?? ''));
      setImportPreview(null);
      setImportError(null);
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!importPreview || !importPreview.report.valid) return;
    onImportNextSession(importPreview.session);
    setShowImporter(false);
    setTargetChapterHint(null);
    setSessionJsonText('');
    setImportPreview(null);
  };

  return (
    <div className="space-y-4">
      {/* Compact Campaign Arc Summary Strip */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[11px] uppercase tracking-wider text-[#E5B85C] font-semibold">
              {dmMode ? (
                <span className="inline-flex items-center gap-1.5">
                  <span>Campaign Architecture · Levels 2–20 · {arc.length} Acts</span>
                  <DmTag label="DM Outline" />
                </span>
              ) : (
                <>Campaign Chronicle · {totalChapters} Chapter{totalChapters === 1 ? '' : 's'} Unlocked</>
              )}
            </div>
            <div className="text-xs sm:text-sm text-[#D1D5DB] tabular-nums">
              Current Act: <strong className="text-[#F3F4F6]">Act {campaign.currentAct}</strong> ·{' '}
              Completed: <strong className="text-[#62C38E]">{campaign.completedSessions.length}</strong>/{totalChapters} ·{' '}
              Loaded: <strong className="text-[#F3F4F6]">{campaign.sessions.length}</strong> ·{' '}
              Squad Avg Level: <strong className="text-[#E5B85C]">{avgLevel}</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setTargetChapterHint(null);
              setShowImporter((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>{showImporter ? 'Close Module Importer' : 'Import Session Module'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                { id: 'all', label: `All Chapters (${totalChapters})` },
                { id: 'main', label: `Main Story (${mainChapterCount})` },
                { id: 'side', label: `Side Stories (${sideStoryCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChapterFilter(tab.id)}
                className={`px-2.5 py-1.5 min-h-[32px] rounded-md font-medium transition-colors cursor-pointer ${
                  chapterFilter === tab.id
                    ? 'bg-[#D4A24C] text-[#11141B] font-semibold'
                    : 'bg-[#11141B] text-[#B4BAC6] border border-white/10 hover:text-[#F3F4F6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleAllActs}
            className="text-xs font-medium text-[#E5B85C] hover:text-[#F3F4F6] cursor-pointer"
          >
            {allExpanded ? 'Collapse All Acts' : 'Expand All Acts'}
          </button>
        </div>
      </section>

      {dmMode && <BestiaryPanel partyLevel={Math.round(Number(avgLevel))} />}
      {dmMode && <EquipmentCompendiumPanel />}

      {/* Deep Session Module Importer & Graph Validator */}
      {showImporter && (
        <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#F3F4F6]">
                Import &amp; Validate Session Module
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                {targetChapterHint
                  ? `Slotting module into ${targetChapterHint}. Runs full scene-graph & XP budget validation.`
                  : 'Paste or upload any SessionModule JSON. Automatically verifies scene links, combat spawns, and XP pacing.'}
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-[#E5B85C] font-medium cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload .json</span>
              <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          <textarea
            rows={5}
            value={sessionJsonText}
            onChange={(e) => {
              setSessionJsonText(e.target.value);
              setImportPreview(null);
            }}
            placeholder="Paste SessionModule JSON here..."
            className="w-full px-3 py-2 rounded-lg bg-[#11141B] border border-white/15 text-xs font-mono text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
          />

          {importError && (
            <div className="rounded-lg bg-[#E26A66]/10 border border-[#E26A66]/40 px-3 py-2 text-xs text-[#E26A66] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{importError}</span>
            </div>
          )}

          {importPreview && (
            <div
              className={`rounded-lg p-3.5 border space-y-2.5 text-xs ${
                importPreview.report.valid
                  ? 'bg-[#11141B] border-[#62C38E]/45'
                  : 'bg-[#E26A66]/10 border-[#E26A66]/45'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-sm text-[#F3F4F6]">
                  Session {importPreview.session.sessionNumber}: {importPreview.session.title}
                </div>
                <span
                  className={`font-semibold ${
                    importPreview.report.valid ? 'text-[#62C38E]' : 'text-[#E26A66]'
                  }`}
                >
                  {importPreview.report.valid ? 'Graph Validated' : 'Validation Failed'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] tabular-nums">
                <div className="rounded bg-[#1A1F2B] px-2.5 py-1.5 border border-white/5">
                  <div className="text-[#9CA3AF]">Session Level</div>
                  <div className="text-[#F3F4F6] font-semibold">
                    {formatSessionLevelLabel(importPreview.session.levelRange, true)}
                  </div>
                </div>
                <div className="rounded bg-[#1A1F2B] px-2.5 py-1.5 border border-white/5">
                  <div className="text-[#9CA3AF]">Reachable Nodes</div>
                  <div className="text-[#F3F4F6] font-semibold">
                    {importPreview.report.stats.reachableNodes}/{importPreview.report.stats.nodeCount}
                  </div>
                </div>
                <div className="rounded bg-[#1A1F2B] px-2.5 py-1.5 border border-white/5">
                  <div className="text-[#9CA3AF]">Combats</div>
                  <div className="text-[#F3F4F6] font-semibold">{importPreview.report.stats.combatCount}</div>
                </div>
                <div className="rounded bg-[#1A1F2B] px-2.5 py-1.5 border border-white/5">
                  <div className="text-[#9CA3AF]">Challenges</div>
                  <div className="text-[#F3F4F6] font-semibold">{importPreview.report.stats.challengeCount}</div>
                </div>
                <div className="rounded bg-[#1A1F2B] px-2.5 py-1.5 border border-white/5">
                  <div className="text-[#9CA3AF]">Est. XP</div>
                  <div className="text-[#62C38E] font-semibold">
                    ~{importPreview.report.stats.estimatedXp} XP
                  </div>
                </div>
              </div>

              {importPreview.report.errors.length > 0 && (
                <div className="space-y-1 text-[#E26A66]">
                  {importPreview.report.errors.map((err, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              )}

              {importPreview.report.warnings.length > 0 && (
                <div className="space-y-1 text-[#E5B85C]">
                  {importPreview.report.warnings.map((warn, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{warn}</span>
                    </div>
                  ))}
                </div>
              )}

              {importPreview.report.valid && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-md bg-[#62C38E] hover:bg-[#75d19e] text-[#11141B] text-xs font-semibold cursor-pointer"
                  >
                    <span>Add Session to Campaign</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {!importPreview && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!sessionJsonText.trim()}
                onClick={handleValidateSession}
                className="px-4 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer"
              >
                Validate Session Graph
              </button>
            </div>
          )}
        </section>
      )}

      {/* Multi-Act Roadmap Grid */}
      <div className="space-y-3.5">
        {arc.map((act) => {
          const isCurrentAct = campaign.currentAct === act.actNumber;
          const actUnlocked = act.chapters.some(isChapterUnlocked);
          if (!actUnlocked && !dmMode) return null;
          const visibleChapters = act.chapters.filter((ch) => {
            if (!dmMode && !isChapterUnlocked(ch)) return false;
            if (chapterFilter === 'main') return ch.chapterKind !== 'side';
            if (chapterFilter === 'side') return ch.chapterKind === 'side';
            return true;
          });
          if (visibleChapters.length === 0) return null;
          const isExpanded = chapterFilter !== 'all' || Boolean(expandedActs[act.actNumber]);
          const countedChapters = dmMode ? act.chapters : act.chapters.filter(isChapterUnlocked);
          const actSideCount = countedChapters.filter((ch) => ch.chapterKind === 'side').length;
          const actMainCount = countedChapters.length - actSideCount;

          return (
            <section
              key={act.actNumber}
              className={`rounded-xl bg-[#1A1F2B] border p-4 space-y-3 ${
                !actUnlocked
                  ? 'border-dashed border-[#A78BFA]/60'
                  : isCurrentAct
                  ? 'border-[#D4A24C]/45'
                  : 'border-white/10'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleActExpanded(act.actNumber)}
                className={`w-full flex flex-wrap items-start justify-between gap-2 text-left cursor-pointer ${
                  !actUnlocked ? 'opacity-50' : ''
                }`}
              >
                <div className="space-y-0.5">
                  <div className="text-[11px] uppercase tracking-wider text-[#E5B85C] font-semibold">
                    {act.levelBand} · {act.region}
                    {isCurrentAct ? ' · Current Act' : ''}
                    {!actUnlocked && <DmTag label="DM · Future Act" className="ml-1.5" />}
                  </div>
                  <h3 className="font-display text-base md:text-lg font-bold text-[#F3F4F6] flex items-center gap-1.5">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-[#D4A24C] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#D4A24C] shrink-0" />
                    )}
                    <span>{act.title}</span>
                  </h3>
                </div>
                <span className="text-[11px] text-[#9CA3AF] tabular-nums shrink-0 pt-1">
                  {actMainCount} Main{actSideCount > 0 ? ` · ${actSideCount} Side` : ''}
                </span>
              </button>
              <p className={`text-xs text-[#B4BAC6] leading-relaxed ${!actUnlocked ? 'opacity-50' : ''}`}>
                {act.summary}
              </p>

              {isExpanded && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {visibleChapters.map((chapter) => {
                    const isSideStory = chapter.chapterKind === 'side';
                    const linkedSession = findLinkedSession(chapter);
                    const isDmOnlyChapter = !isChapterUnlocked(chapter);
                    const isCompleted = completedSessionNums.has(chapter.sessionNumber);
                    const isActive = Boolean(linkedSession && campaign.activeSessionId === linkedSession.id);
                    const gate = linkedSession
                      ? validatePartyForSession(activeParty, linkedSession.levelRange)
                      : null;

                    return (
                      <div
                        key={chapter.chapterNumber}
                        {...longPressProps(() => ({
                          title: `Session ${chapter.sessionNumber}: ${linkedSession?.title ?? chapter.title}`,
                          subtitle: `${chapter.region} · ${formatSessionLevelLabel(chapter.levelRange)}${
                            isSideStory ? ` · Side Story${chapter.sideStoryTag ? ` (${chapter.sideStoryTag})` : ''}` : ''
                          }`,
                          badge: isCompleted ? 'Completed' : linkedSession ? 'Playable' : isSideStory ? 'Side Story' : 'Planned',
                          accent: isCompleted ? 'green' : isSideStory ? 'blue' : linkedSession ? 'gold' : 'blue',
                          stats: [
                            { label: 'Session Level', value: formatSessionLevelLabel(chapter.levelRange) },
                            {
                              label: 'Story Track',
                              value: isSideStory ? chapter.sideStoryTag ?? 'Side Story' : 'Main Arc',
                            },
                            { label: 'Venture-Captain', value: linkedSession?.ventureCaptain ?? chapter.ventureCaptain },
                          ],
                          sections: [
                            { heading: 'Expedition Premise', body: linkedSession?.summary ?? chapter.premise },
                            ...(chapter.continuityHooks.length > 0
                              ? [
                                  {
                                    heading: 'Campaign Continuity Hooks',
                                    body: chapter.continuityHooks.map((h) => `• ${h}`).join('\n'),
                                  },
                                ]
                              : []),
                          ],
                        }))}
                        className={`rounded-lg bg-[#11141B] border p-3.5 flex flex-col justify-between gap-3 ${
                          isDmOnlyChapter
                            ? DM_DIM_CLASS
                            : isCompleted
                            ? 'border-[#62C38E]/35'
                            : linkedSession
                            ? 'border-[#D4A24C]/40'
                            : isSideStory
                            ? 'border-[#6DA3E8]/35'
                            : 'border-white/10'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                            <span className="text-[#9CA3AF] font-medium flex items-center gap-1.5 flex-wrap">
                              <span>
                                Session {chapter.sessionNumber} · {formatSessionLevelLabel(chapter.levelRange)}
                              </span>
                              {isSideStory && (
                                <span className="text-[#6DA3E8] font-semibold">
                                  · Side Story{chapter.sideStoryTag ? ` (${chapter.sideStoryTag})` : ''}
                                </span>
                              )}
                            </span>
                            {isCompleted ? (
                              <span className="text-[#62C38E] font-semibold inline-flex items-center gap-1 shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                              </span>
                            ) : linkedSession ? (
                              <span className="text-[#E5B85C] font-semibold shrink-0">
                                {isActive ? 'In Progress' : 'Module Ready'}
                              </span>
                            ) : (
                              <span className="text-[#9CA3AF] inline-flex items-center gap-1 shrink-0">
                                <Lock className="w-3 h-3" /> Planned
                                <DmTag />
                              </span>
                            )}
                          </div>

                          <h4 className="font-display text-sm md:text-base font-bold text-[#F3F4F6]">
                            {linkedSession?.title ?? chapter.title}
                          </h4>

                          <div className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
                            <MapPin className="w-3 h-3 text-[#D4A24C] shrink-0" />
                            <span className="truncate">
                              {linkedSession?.golarionRegion ?? chapter.region} ·{' '}
                              {linkedSession?.ventureCaptain ?? chapter.ventureCaptain}
                            </span>
                          </div>

                          <p className="text-xs text-[#B4BAC6] leading-relaxed">
                            {linkedSession?.summary ?? chapter.premise}
                          </p>

                          {CHAPTER_BATTLEMAP_PREVIEWS[chapter.sessionNumber] && (
                            <div className="pt-1">
                              <div className="relative h-20 w-full rounded-md overflow-hidden border border-white/10 bg-[#0B0E14]">
                                <img
                                  src={CHAPTER_BATTLEMAP_PREVIEWS[chapter.sessionNumber].url}
                                  alt={CHAPTER_BATTLEMAP_PREVIEWS[chapter.sessionNumber].label}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-center opacity-85"
                                />
                                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#11141B]/95 via-[#11141B]/60 to-transparent px-2 py-1 flex items-center justify-between gap-2 text-[10px]">
                                  <span className="text-[#E5B85C] font-semibold truncate">
                                    Battlemap Ready · {CHAPTER_BATTLEMAP_PREVIEWS[chapter.sessionNumber].label}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}

                          {chapter.continuityHooks.length > 0 && (
                            <div className="pt-1 space-y-0.5 text-[11px] text-[#9CA3AF]">
                              {chapter.continuityHooks.map((hook, i) => (
                                <div key={i}>• {hook}</div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                          {linkedSession ? (
                            <>
                              <span className="text-[11px] text-[#9CA3AF] truncate">
                                {gate && !gate.valid ? gate.reasons[0] : 'Squad meets session level'}
                              </span>
                              <button
                                type="button"
                                disabled={!gate?.valid}
                                onClick={() => onStartSession(linkedSession.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5" />
                                <span>
                                  {isActive ? 'Resume' : isCompleted ? 'Replay' : 'Launch'}
                                </span>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={activeParty.length !== 4}
                                onClick={() => onContinueToNextSession(chapter.sessionNumber)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5" />
                                <span>Continue (No Upload)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTargetChapterHint(`Session ${chapter.sessionNumber}: ${chapter.title}`);
                                  setShowImporter(true);
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-[#9CA3AF] hover:text-[#E5B85C] text-xs font-medium whitespace-nowrap cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>Custom JSON</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}

        {/* Custom Extra Sessions Beyond Planned 26-Chapter Roadmap */}
        {customExtraSessions.length > 0 && (
          <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
            <h3 className="font-display text-base font-bold text-[#F3F4F6]">
              Additional Imported Expeditions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {customExtraSessions.map((s) => {
                const gate = validatePartyForSession(activeParty, s.levelRange);
                return (
                  <div
                    key={s.id}
                    className="rounded-lg bg-[#11141B] border border-[#D4A24C]/35 p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="text-[11px] text-[#E5B85C] font-semibold tabular-nums">
                        Session {s.sessionNumber} · {formatSessionLevelLabel(s.levelRange)}
                      </div>
                      <h4 className="font-display text-sm font-bold text-[#F3F4F6]">{s.title}</h4>
                      <p className="text-xs text-[#B4BAC6]">{s.summary}</p>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={!gate.valid}
                        onClick={() => onStartSession(s.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Launch</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
   2. DOWNTIME, LEVEL-UP BENCH, QUARTERMASTER & PARTY VAULT
   ========================================================================= */

interface DowntimeVaultPanelProps {
  campaign: CampaignState;
  activeParty: CharacterSheet[];
  onEarnIncome: (pcId: string, skill: SkillKey, taskLevel: number, days: number) => EarnIncomeResult | null;
  onRecordDowntimeProject: (pcId: string, kind: DowntimeProject, days: number, description: string) => boolean;
  onLevelUpCharacter: (pcId: string) => void;
  onBuyLodgeSupply: (item: OutfitterSupplyItem, targetPcId: string) => void;
  onSellVaultItem: (itemId: string) => void;
  onAssignVaultItem: (itemId: string, pcId: string) => void;
  onPackVaultConsumable: (itemId: string, pcId: string) => void;
  onTransferRune: (req: RuneTransferRequest) => RuneTransferResult;
}

export const DowntimeVaultPanel: React.FC<DowntimeVaultPanelProps> = ({
  campaign,
  activeParty,
  onEarnIncome,
  onRecordDowntimeProject,
  onLevelUpCharacter,
  onBuyLodgeSupply,
  onSellVaultItem,
  onAssignVaultItem,
  onPackVaultConsumable,
  onTransferRune,
}) => {
  const { longPressProps } = useInspect();
  const treasuryGp = campaign.treasuryGp ?? 24;
  const vaultItems = (campaign.vaultItems ?? []).filter((v) => !v.sold);
  const downtimeLog = campaign.downtimeLog ?? [];
  const latestSessionNum = getDowntimeBudget(campaign).sessionNumber;

  // Grand Lodge Rune Forge (PF2e Fundamental Rune Transfer) state
  const runeForgeRef = useRef<HTMLElement | null>(null);
  const vaultItemsWithRunes = vaultItems
    .map((item) => ({ item, runes: detectVaultFundamentalRunes(item) }))
    .filter((entry) => entry.runes.length > 0);
  const [runeMode, setRuneMode] = useState<'vault' | 'weapon' | 'armor'>(
    vaultItemsWithRunes.length > 0 ? 'vault' : 'weapon'
  );
  const [runeVaultItemId, setRuneVaultItemId] = useState<string>(
    vaultItemsWithRunes[0]?.item.id ?? ''
  );
  const [runeVaultKind, setRuneVaultKind] = useState<FundamentalRuneKind>(
    vaultItemsWithRunes[0]?.runes[0]?.kind ?? 'weapon_potency'
  );
  const [runeSrcPcId, setRuneSrcPcId] = useState<string>(activeParty[0]?.id ?? '');
  const [runeSrcWeaponId, setRuneSrcWeaponId] = useState<string>(
    activeParty[0]?.weapons[0]?.id ?? ''
  );
  const [runeDstPcId, setRuneDstPcId] = useState<string>(
    activeParty[1]?.id ?? activeParty[0]?.id ?? ''
  );
  const [runeDstWeaponId, setRuneDstWeaponId] = useState<string>(
    (activeParty[1] ?? activeParty[0])?.weapons[0]?.id ?? ''
  );
  const [runeWeaponKind, setRuneWeaponKind] = useState<'weapon_potency' | 'weapon_striking'>(
    'weapon_potency'
  );
  const [runeArmorKind, setRuneArmorKind] = useState<'armor_potency' | 'armor_resilient'>(
    'armor_potency'
  );
  const [runeNotice, setRuneNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const selectedVaultRuneEntry =
    vaultItemsWithRunes.find((entry) => entry.item.id === runeVaultItemId) ??
    vaultItemsWithRunes[0] ??
    null;
  const activeVaultRune =
    selectedVaultRuneEntry?.runes.find((r) => r.kind === runeVaultKind) ??
    selectedVaultRuneEntry?.runes[0] ??
    null;

  const runeSrcPc = activeParty.find((p) => p.id === runeSrcPcId) ?? activeParty[0];
  const runeSrcWeapon =
    runeSrcPc?.weapons.find((w) => w.id === runeSrcWeaponId) ?? runeSrcPc?.weapons[0];
  const runeDstPc = activeParty.find((p) => p.id === runeDstPcId) ?? activeParty[0];
  const runeDstWeapon =
    runeDstPc?.weapons.find((w) => w.id === runeDstWeaponId) ?? runeDstPc?.weapons[0];

  const jumpToVaultRuneTransfer = (itemId: string) => {
    const match = vaultItemsWithRunes.find((e) => e.item.id === itemId);
    setRuneMode('vault');
    setRuneVaultItemId(itemId);
    if (match?.runes[0]) {
      setRuneVaultKind(match.runes[0].kind);
    }
    setRuneNotice(null);
    runeForgeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleExecuteRuneTransfer = () => {
    let req: RuneTransferRequest | null = null;
    if (runeMode === 'vault') {
      if (!selectedVaultRuneEntry || !activeVaultRune || !runeDstPc) return;
      if (activeVaultRune.kind === 'weapon_potency' || activeVaultRune.kind === 'weapon_striking') {
        if (!runeDstWeapon) return;
        req = {
          mode: 'vault_to_weapon',
          vaultItemId: selectedVaultRuneEntry.item.id,
          runeKind: activeVaultRune.kind,
          targetPcId: runeDstPc.id,
          targetWeaponId: runeDstWeapon.id,
        };
      } else {
        req = {
          mode: 'vault_to_armor',
          vaultItemId: selectedVaultRuneEntry.item.id,
          runeKind: activeVaultRune.kind,
          targetPcId: runeDstPc.id,
        };
      }
    } else if (runeMode === 'weapon') {
      if (!runeSrcPc || !runeSrcWeapon || !runeDstPc || !runeDstWeapon) return;
      req = {
        mode: 'weapon_to_weapon',
        sourcePcId: runeSrcPc.id,
        sourceWeaponId: runeSrcWeapon.id,
        runeKind: runeWeaponKind,
        targetPcId: runeDstPc.id,
        targetWeaponId: runeDstWeapon.id,
      };
    } else {
      if (!runeSrcPc || !runeDstPc) return;
      req = {
        mode: 'armor_to_armor',
        sourcePcId: runeSrcPc.id,
        runeKind: runeArmorKind,
        targetPcId: runeDstPc.id,
      };
    }

    const res = onTransferRune(req);
    setRuneNotice({
      ok: res.ok,
      text: res.ok ? res.summary ?? 'Fundamental rune transferred.' : res.error ?? 'Transfer failed.',
    });
  };

  // Earn Income form state
  const [dtPcId, setDtPcId] = useState<string>(activeParty[0]?.id ?? '');
  const selectedDtPc = activeParty.find((p) => p.id === dtPcId) ?? activeParty[0];

  const profLabel = (rank: number) =>
    rank >= 8 ? 'L' : rank >= 6 ? 'M' : rank >= 4 ? 'E' : 'T';

  const trainedSkills: Array<{ key: SkillKey; mod: number; profRank: string }> = selectedDtPc
    ? (Object.entries(selectedDtPc.skills)
        .filter(([, val]) => val.profRank > 0)
        .map(([k, val]) => ({ key: k as SkillKey, mod: val.modifier, profRank: profLabel(val.profRank) }))
        .sort((a, b) => b.mod - a.mod))
    : [];

  const [dtSkill, setDtSkill] = useState<SkillKey>(trainedSkills[0]?.key ?? 'crafting');
  const [dtTaskLevel, setDtTaskLevel] = useState<number>(Math.max(0, selectedDtPc?.level ?? 1));
  const { total: downtimeDays, remaining: remainingDays } = getDowntimeBudget(campaign, selectedDtPc);
  const [projectKind, setProjectKind] = useState<DowntimeProject>('Research');
  const [projectDescription, setProjectDescription] = useState('');
  const [projectNotice, setProjectNotice] = useState('');
  const [dtDays, setDtDays] = useState<number>(8);
  const [lastEarnResult, setLastEarnResult] = useState<EarnIncomeResult | null>(null);

  // Quartermaster state
  const [shopPcId, setShopPcId] = useState<string>(activeParty[0]?.id ?? '');
  const [shopCategory, setShopCategory] = useState<'all' | OutfitterSupplyItem['category']>('all');
  const [shopNotice, setShopNotice] = useState<string | null>(null);

  const highestPartyLevel = Math.max(...activeParty.map((p) => p.level), 1);
  const availableSupplies = ABSALOM_OUTFITTER_CATALOG.filter((item) => {
    const levelOk = (item.minLevel ?? 1) <= highestPartyLevel + 1;
    const catOk = shopCategory === 'all' || item.category === shopCategory;
    return levelOk && catOk;
  });

  const alreadyDidDowntime =
    selectedDtPc != null && selectedDtPc.downtimeCompletedSession === latestSessionNum;

  const activeSkillKey: SkillKey = trainedSkills.some((s) => s.key === dtSkill)
    ? dtSkill
    : (trainedSkills[0]?.key ?? 'crafting');
  const activeSkillMod = selectedDtPc?.skills[activeSkillKey]?.modifier ?? 0;
  const levelDcs: Record<number, number> = { 0: 14, 1: 15, 2: 16, 3: 18, 4: 19, 5: 20, 6: 22 };
  const previewDc = levelDcs[dtTaskLevel] ?? 15;

  const handleRunEarnIncome = () => {
    if (!selectedDtPc || alreadyDidDowntime || !remainingDays) return;
    const res = onEarnIncome(selectedDtPc.id, activeSkillKey, dtTaskLevel, Math.min(dtDays, remainingDays));
    if (res) setLastEarnResult(res);
  };

  const handleBuyClick = (item: OutfitterSupplyItem) => {
    const targetId = shopPcId || activeParty[0]?.id;
    if (!targetId || treasuryGp < item.priceGp) return;
    onBuyLodgeSupply(item, targetId);
    const targetName = activeParty.find((p) => p.id === targetId)?.name ?? 'Agent';
    setShopNotice(`Requisitioned ${item.name} for ${targetName} (-${item.priceGp} gp).`);
    setTimeout(() => setShopNotice(null), 3500);
  };

  const levelReadyCount = campaign.roster.filter((p) => p.pendingLevelUp || p.xp >= 1000).length;

  return (
    <div className="space-y-4">
      {/* Compact Treasury & Downtime Status Bar */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Campaign Treasury</div>
          <div className="font-mono text-lg font-bold text-[#E5B85C]">{formatGpAmount(treasuryGp)}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Level-Ups Ready</div>
          <div className={`font-mono text-lg font-bold ${levelReadyCount > 0 ? 'text-[#62C38E]' : 'text-[#F3F4F6]'}`}>
            {levelReadyCount}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Party Vault Items</div>
          <div className="font-mono text-lg font-bold text-[#F3F4F6]">{vaultItems.length}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Downtime Block</div>
          <div className="font-mono text-sm font-semibold text-[#D1D5DB] mt-1">
            {latestSessionNum === 0 ? 'Pre-Expedition' : `Post-Session ${latestSessionNum}`}
          </div>
        </div>
      </section>

      {/* 1. Level-Up & XP Advancement Bench */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <ArrowUpCircle className="w-4 h-4 text-[#D4A24C]" />
              <span>Squad Advancement &amp; Level-Up Bench</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              PF2e Remastered progression: 1,000 XP per level. Apply quick level-up scaling here or re-import an updated Pathbuilder 2e JSON in Roster.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {activeParty.map((pc) => {
            const ready = Boolean(pc.pendingLevelUp || pc.xp >= 1000);
            const pct = Math.min(100, Math.round((pc.xp / 1000) * 100));
            const preview = previewPf2eLevelUp(pc);
            return (
              <div
                key={pc.id}
                {...longPressProps(() => buildCharacterInspect(pc))}
                className={`rounded-lg bg-[#11141B] border p-3 flex flex-col justify-between gap-2.5 ${
                  ready ? 'border-[#62C38E]/55' : 'border-white/10'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    {pc.portraitUrl ? (
                      <img
                        src={pc.portraitUrl}
                        alt={pc.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover object-top ring-1 ring-[#D4A24C]/55 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-[#F3F4F6] shrink-0"
                        style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                      >
                        {getCharacterInitials(pc.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F3F4F6] truncate">{pc.name}</div>
                      <div className="text-[11px] text-[#9CA3AF] tabular-nums">
                        Level {pc.level} {pc.className}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-[#9CA3AF]">XP Progress</span>
                      <span className={ready ? 'text-[#62C38E] font-semibold' : 'text-[#D1D5DB]'}>
                        {ready ? 'Ready to Level!' : `${pc.xp} / 1,000 XP`}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all ${ready ? 'bg-[#62C38E]' : 'bg-[#D4A24C]'}`}
                        style={{ width: `${ready ? 100 : pct}%` }}
                      />
                    </div>
                  </div>

                  {ready && (
                    <div className="text-[11px] text-[#B4BAC6] bg-[#1A1F2B] rounded p-2 border border-white/5 space-y-1 tabular-nums">
                      <div>
                        Lvl {preview.fromLevel} → {preview.toLevel} · +{preview.hpGain} HP (Max {preview.newMaxHp}) · AC {preview.newAc}
                      </div>
                      {preview.highlights.length > 0 && (
                        <div className="text-[10px] text-[#62C38E] leading-snug">
                          {preview.highlights.join(' · ')}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {ready ? (
                  <button
                    type="button"
                    onClick={() => onLevelUpCharacter(pc.id)}
                    className="w-full py-2 min-h-[36px] rounded-md bg-[#62C38E] hover:bg-[#75d19e] text-[#11141B] text-xs font-semibold cursor-pointer"
                  >
                    Apply Level {preview.toLevel} Upgrade
                  </button>
                ) : (
                  <div className="text-[11px] text-[#9CA3AF] tabular-nums">
                    {1000 - pc.xp} XP needed for Level {pc.level + 1}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. PF2e Remastered Between-Session Downtime (Earn Income) */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Hammer className="w-4 h-4 text-[#D4A24C]" />
              <span>Grand Lodge Downtime · Earn Income</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Each agent has {downtimeDays} days in this window. {selectedDtPc?.name ?? 'Selected agent'} has {remainingDays} days remaining.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end text-xs">
          <label className="space-y-1">
            <span className="text-[#9CA3AF] block">Agent</span>
            <select
              value={selectedDtPc?.id ?? ''}
              onChange={(e) => {
                const nextId = e.target.value;
                setDtPcId(nextId);
                const nextPc = activeParty.find((p) => p.id === nextId);
                if (nextPc) setDtTaskLevel(Math.max(0, nextPc.level));
              }}
              className="w-full px-2.5 py-2 min-h-[38px] rounded-md bg-[#11141B] border border-white/15 text-[#F3F4F6]"
            >
              {activeParty.map((pc) => (
                <option key={pc.id} value={pc.id}>
                  {pc.name} (Lvl {pc.level})
                  {pc.downtimeCompletedSession === latestSessionNum ? ' · Done' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[#9CA3AF] block">Trained Skill</span>
            <select
              value={activeSkillKey}
              onChange={(e) => setDtSkill(e.target.value as SkillKey)}
              className="w-full px-2.5 py-2 min-h-[38px] rounded-md bg-[#11141B] border border-white/15 text-[#F3F4F6]"
            >
              {trainedSkills.map((sk) => (
                <option key={sk.key} value={sk.key}>
                  {sk.key.charAt(0).toUpperCase() + sk.key.slice(1)} ({formatMod(sk.mod)} · {sk.profRank})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[#9CA3AF] block tabular-nums">Task Level (DC {previewDc})</span>
            <select
              value={dtTaskLevel}
              onChange={(e) => setDtTaskLevel(Number(e.target.value))}
              className="w-full px-2.5 py-2 min-h-[38px] rounded-md bg-[#11141B] border border-white/15 text-[#F3F4F6] tabular-nums"
            >
              {Array.from({ length: Math.min(6, (selectedDtPc?.level ?? 1) + 1) }, (_, lvl) => (
                <option key={lvl} value={lvl}>
                  Level {lvl} Task (DC {levelDcs[lvl] ?? 15})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[#9CA3AF] block">Downtime Days</span>
            <select
              value={Math.min(dtDays, remainingDays)}
              onChange={(e) => setDtDays(Number(e.target.value))}
              className="w-full px-2.5 py-2 min-h-[38px] rounded-md bg-[#11141B] border border-white/15 text-[#F3F4F6] tabular-nums"
            >
              {Array.from({ length: remainingDays }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d} {d === 1 ? 'Day' : 'Days'}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={!selectedDtPc || alreadyDidDowntime || !remainingDays || trainedSkills.length === 0}
            onClick={handleRunEarnIncome}
            className="w-full px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer tabular-nums"
          >
            {alreadyDidDowntime
              ? 'Downtime Completed'
              : `Roll ${formatMod(activeSkillMod)} vs DC ${previewDc}`}
          </button>
        </div>

        {lastEarnResult && (
          <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/35 px-3 py-2 text-xs text-[#D1D5DB] flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>{lastEarnResult.record.summary}</span>
            <span className="font-mono font-semibold text-[#62C38E]">
              +{formatGpAmount(lastEarnResult.totalGp)} to Treasury
            </span>
          </div>
        )}

        <div className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-2">
          <h4 className="text-sm font-semibold text-[#F3F4F6]">Allocate days to a personal project</h4>
          <p className="text-xs text-[#9CA3AF]">Reserve time for research, crafting, retraining, learning spells, faction service or personal goals. This records the project in the chronicle; item creation, feat swaps and spell changes require separate rules adjudication.</p>
          <select value={projectKind} onChange={(e) => setProjectKind(e.target.value as DowntimeProject)} className="w-full bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-xs text-[#F3F4F6]">
            {DOWNTIME_PROJECTS.map(kind => <option key={kind}>{kind}</option>)}
          </select>
          <input value={projectDescription} onChange={e => setProjectDescription(e.target.value)} maxLength={240} placeholder="Describe this character’s project" className="w-full bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-xs text-[#F3F4F6]" />
          <button type="button" disabled={!selectedDtPc || !remainingDays || !projectDescription.trim()} onClick={() => {
            if (selectedDtPc && onRecordDowntimeProject(selectedDtPc.id, projectKind, Math.min(dtDays, remainingDays), projectDescription)) {
              setProjectDescription(''); setProjectNotice('Project recorded; remaining days updated.');
            } else setProjectNotice('Project could not be recorded.');
          }} className="px-3 py-2 rounded bg-[#D4A24C] disabled:opacity-40 text-[#11141B] text-xs font-semibold">Reserve {Math.min(dtDays, remainingDays)} day(s)</button>
          {projectNotice && <p className="text-xs text-[#9CA3AF]">{projectNotice}</p>}
        </div>
        {downtimeLog.length > 0 && (
          <div className="space-y-1 pt-1">
            <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF] font-semibold">
              Recent Downtime Ledger
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {downtimeLog.slice(0, 6).map((entry) => (
                <div
                  key={entry.id}
                  className="text-xs text-[#B4BAC6] bg-[#11141B] rounded px-2.5 py-1.5 border border-white/5 flex items-center justify-between gap-2"
                >
                  <span className="truncate">{entry.summary}</span>
                  {typeof entry.goldDeltaGp === 'number' && entry.goldDeltaGp !== 0 && (
                    <span
                      className={`font-mono text-[11px] font-semibold shrink-0 tabular-nums ${
                        entry.goldDeltaGp > 0 ? 'text-[#62C38E]' : 'text-[#E5B85C]'
                      }`}
                    >
                      {entry.goldDeltaGp > 0 ? '+' : ''}
                      {formatGpAmount(entry.goldDeltaGp)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Lodge Quartermaster & Shared Party Vault */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left 7 Cols: Persistent Lodge Quartermaster */}
        <section className="lg:col-span-7 rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#D4A24C]" />
                <span>Grand Lodge Quartermaster</span>
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Stock scales automatically as your squad levels up (currently stocking up to Level {highestPartyLevel + 1} gear).
              </p>
            </div>
            <select
              value={shopPcId}
              onChange={(e) => setShopPcId(e.target.value)}
              className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
            >
              {activeParty.map((pc) => (
                <option key={pc.id} value={pc.id}>
                  Assign to: {pc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {(['all', 'potion', 'bomb', 'scroll', 'elixir', 'talisman'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setShopCategory(cat)}
                className={`px-2.5 py-1 min-h-[30px] rounded-md font-medium capitalize transition-colors cursor-pointer ${
                  shopCategory === cat
                    ? 'bg-[#D4A24C]/20 text-[#E5B85C] border border-[#D4A24C]/45'
                    : 'bg-[#11141B] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/10'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {shopNotice && (
            <div className="text-xs text-[#62C38E] bg-[#62C38E]/10 border border-[#62C38E]/30 rounded-md px-3 py-1.5">
              {shopNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[380px] overflow-y-auto pr-1">
            {availableSupplies.map((item) => {
              const canAfford = treasuryGp >= item.priceGp;
              return (
                <div
                  key={item.catalogId}
                  {...longPressProps(() =>
                    buildConsumableInspect({
                      id: item.catalogId,
                      quantity: 1,
                      usedThisSession: 0,
                      ...item.template,
                    })
                  )}
                  className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 flex flex-col justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F3F4F6]">{item.name}</span>
                      <span className="font-mono font-bold text-[#E5B85C] shrink-0 tabular-nums">
                        {item.priceGp} gp
                      </span>
                    </div>
                    <div className="text-[11px] text-[#9CA3AF]">
                      {item.shortTag}
                      {(item.minLevel ?? 1) > 1 ? ` · Lvl ${item.minLevel}+` : ''}
                    </div>
                    <p className="text-[11px] text-[#B4BAC6] leading-snug">{item.description}</p>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleBuyClick(item)}
                      className="px-3 py-1 min-h-[30px] rounded bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] disabled:opacity-40 text-[#E5B85C] text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      Requisition
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 5 Cols: Shared Party Expedition Vault */}
        <section className="lg:col-span-5 rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#D4A24C]" />
              <span>Shared Party Vault ({vaultItems.length})</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Relics, gear, and salvaged supplies carried forward between sessions. Pack usable items or sell surplus treasure into Treasury (50% PF2e market rate).
            </p>
          </div>

          {vaultItems.length === 0 ? (
            <div className="rounded-lg bg-[#11141B] border border-white/10 p-4 text-xs text-[#9CA3AF] leading-relaxed">
              Recovered loot from completed sessions will be stored here so you can assign, pack, or liquidate treasure between expeditions.
            </div>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {vaultItems.map((item: CampaignVaultItem) => {
                const sellValue = Math.max(1, Math.round(item.gpValue * 0.5 * 100) / 100);
                return (
                  <div
                    key={item.id}
                    {...longPressProps(() => ({
                      title: item.name,
                      subtitle: `Vault Treasure · Session ${item.originSession}`,
                      badge: `${item.gpValue} gp`,
                      accent: 'gold',
                      stats: [
                        { label: 'Market Value', value: `${item.gpValue} gp` },
                        { label: 'Resale (50%)', value: `${sellValue} gp` },
                      ],
                      sections: [{ heading: 'Description', body: item.description }],
                    }))}
                    className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#F3F4F6]">{item.name}</div>
                        <div className="text-[11px] text-[#9CA3AF]">
                          Session {item.originSession} · Value {item.gpValue} gp
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSellVaultItem(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[#E5B85C] text-[11px] font-medium shrink-0 cursor-pointer tabular-nums"
                      >
                        <Coins className="w-3 h-3" />
                        <span>Sell +{sellValue} gp</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-[#B4BAC6]">{item.description}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5">
                      <select
                        value={item.assignedToPcId ?? ''}
                        onChange={(e) => onAssignVaultItem(item.id, e.target.value)}
                        className="px-2 py-1 min-h-[28px] rounded bg-[#1A1F2B] border border-white/10 text-[11px] text-[#D1D5DB]"
                      >
                        <option value="">Unassigned (Party Pack)</option>
                        {activeParty.map((pc) => (
                          <option key={pc.id} value={pc.id}>
                            Held by {pc.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {detectVaultFundamentalRunes(item).length > 0 && (
                          <button
                            type="button"
                            onClick={() => jumpToVaultRuneTransfer(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C] text-[11px] font-semibold cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Transfer Rune</span>
                          </button>
                        )}
                        {item.isConsumable && (
                          <button
                            type="button"
                            onClick={() =>
                              onPackVaultConsumable(item.id, item.assignedToPcId || activeParty[0]?.id || '')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded bg-[#62C38E]/15 hover:bg-[#62C38E] hover:text-[#11141B] text-[#62C38E] text-[11px] font-semibold cursor-pointer"
                          >
                            <Package className="w-3 h-3" />
                            <span>Pack for Combat</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Grand Lodge Rune Forge: PF2e Remastered Fundamental Rune Transfer */}
      <section
        ref={runeForgeRef}
        className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/25 p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4A24C]" />
              <span>Grand Lodge Rune Forge · Transfer Fundamental Runes</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              PF2e Remastered rune-smithing: move or swap Weapon Potency, Striking, Armor Potency, and Resilient runes between Party Vault items and squad gear for 10% of the moved rune’s Price (10% of the higher-level rune when swapping).
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-[#11141B] border border-white/10 p-0.5 text-[11px] shrink-0 self-start">
            <button
              type="button"
              onClick={() => {
                setRuneMode('vault');
                setRuneNotice(null);
              }}
              className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                runeMode === 'vault'
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              From Party Vault{vaultItemsWithRunes.length > 0 ? ` (${vaultItemsWithRunes.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => {
                setRuneMode('weapon');
                setRuneNotice(null);
              }}
              className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                runeMode === 'weapon'
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              Weapon ↔ Weapon
            </button>
            <button
              type="button"
              onClick={() => {
                setRuneMode('armor');
                setRuneNotice(null);
              }}
              className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                runeMode === 'armor'
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              Armor ↔ Armor
            </button>
          </div>
        </div>

        {/* Mode 1: From Party Vault -> PC Weapon / Armor */}
        {runeMode === 'vault' && (
          vaultItemsWithRunes.length === 0 ? (
            <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 text-xs text-[#9CA3AF]">
              No items with transferable fundamental runes are currently stored in the Party Vault. Recover runestones or enchanted gear during sessions, or switch to <strong className="text-[#F3F4F6]">Weapon ↔ Weapon</strong> / <strong className="text-[#F3F4F6]">Armor ↔ Armor</strong> to move runes already etched onto squad equipment.
            </div>
          ) : (() => {
            const isWeaponRune =
              activeVaultRune?.kind === 'weapon_potency' || activeVaultRune?.kind === 'weapon_striking';
            const feeGp = activeVaultRune?.transferCostGp ?? 0;
            const canAfford = treasuryGp >= feeGp;

            let previewText = '';
            let blockReason: string | null = null;
            if (activeVaultRune && runeDstPc) {
              if (isWeaponRune && runeDstWeapon) {
                const curPot = getWeaponPotencyTier(runeDstWeapon);
                const curStr = getWeaponStrikingTier(runeDstWeapon);
                if (activeVaultRune.kind === 'weapon_potency' && curPot >= activeVaultRune.tier) {
                  blockReason = `${runeDstWeapon.name} already has +${curPot} Potency.`;
                } else if (activeVaultRune.kind === 'weapon_striking' && curStr >= activeVaultRune.tier) {
                  blockReason = `${runeDstWeapon.name} already has an equal or higher Striking rune.`;
                } else {
                  const nextPot = (activeVaultRune.kind === 'weapon_potency' ? activeVaultRune.tier : curPot) as 0 | 1 | 2 | 3;
                  const nextStr = (activeVaultRune.kind === 'weapon_striking' ? activeVaultRune.tier : curStr) as 0 | 1 | 2 | 3;
                  const nextName = formatWeaponNameWithRunes(runeDstWeapon.name, nextPot, nextStr);
                  const nextAtk =
                    activeVaultRune.kind === 'weapon_potency'
                      ? runeDstWeapon.attackBonus + (activeVaultRune.tier - curPot)
                      : runeDstWeapon.attackBonus;
                  const nextDice =
                    activeVaultRune.kind === 'weapon_striking'
                      ? Math.max(runeDstWeapon.damageDice, activeVaultRune.tier + 1)
                      : runeDstWeapon.damageDice;
                  previewText = `${runeDstWeapon.name} (${formatMod(runeDstWeapon.attackBonus)}, ${runeDstWeapon.damageDice}d${runeDstWeapon.damageDie}) → ${nextName} (${formatMod(nextAtk)}, ${nextDice}d${runeDstWeapon.damageDie})`;
                }
              } else if (!isWeaponRune) {
                const curPot = getArmorPotencyTier(runeDstPc);
                const curRes = getArmorResilientTier(runeDstPc);
                if (activeVaultRune.kind === 'armor_potency' && curPot >= activeVaultRune.tier) {
                  blockReason = `${runeDstPc.name}’s armor already has +${curPot} Potency.`;
                } else if (activeVaultRune.kind === 'armor_resilient' && curRes >= activeVaultRune.tier) {
                  blockReason = `${runeDstPc.name}’s armor already has an equal or higher Resilient rune.`;
                } else if (activeVaultRune.kind === 'armor_potency') {
                  previewText = `${runeDstPc.name} Armor AC ${runeDstPc.ac} → AC ${runeDstPc.ac + (activeVaultRune.tier - curPot)}`;
                } else {
                  const delta = activeVaultRune.tier - curRes;
                  previewText = `${runeDstPc.name} Saves +${delta} (Fort/Ref/Will)`;
                }
              }
            }
            if (!canAfford && !blockReason) {
              blockReason = `Need ${formatGpAmount(feeGp)} in Treasury.`;
            }

            return (
              <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-3 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9CA3AF] font-medium block">Source Vault Item</span>
                    <select
                      value={selectedVaultRuneEntry?.item.id ?? ''}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setRuneVaultItemId(nextId);
                        const nextEntry = vaultItemsWithRunes.find((v) => v.item.id === nextId);
                        if (nextEntry?.runes[0]) setRuneVaultKind(nextEntry.runes[0].kind);
                        setRuneNotice(null);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {vaultItemsWithRunes.map(({ item, runes }) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({runes.map((r) => r.name).join(', ')})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9CA3AF] font-medium block">Rune to Transfer</span>
                    <select
                      value={activeVaultRune?.kind ?? ''}
                      onChange={(e) => {
                        setRuneVaultKind(e.target.value as FundamentalRuneKind);
                        setRuneNotice(null);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {(selectedVaultRuneEntry?.runes ?? []).map((r) => (
                        <option key={r.kind} value={r.kind}>
                          {r.name} (Fee: {formatGpAmount(r.transferCostGp)})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9CA3AF] font-medium block">
                      {isWeaponRune ? 'Recipient & Weapon' : 'Recipient Armor'}
                    </span>
                    <div className="flex gap-1.5">
                      <select
                        value={runeDstPc?.id ?? ''}
                        onChange={(e) => {
                          const nextPc = activeParty.find((p) => p.id === e.target.value);
                          setRuneDstPcId(e.target.value);
                          setRuneDstWeaponId(nextPc?.weapons[0]?.id ?? '');
                          setRuneNotice(null);
                        }}
                        className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                      >
                        {activeParty.map((pc) => (
                          <option key={pc.id} value={pc.id}>
                            {pc.name}
                          </option>
                        ))}
                      </select>
                      {isWeaponRune && runeDstPc && (
                        <select
                          value={runeDstWeapon?.id ?? ''}
                          onChange={(e) => {
                            setRuneDstWeaponId(e.target.value);
                            setRuneNotice(null);
                          }}
                          className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                        >
                          {runeDstPc.weapons.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-white/5">
                  <div className="space-y-0.5">
                    {blockReason ? (
                      <div className="text-[#E26A66] font-medium">{blockReason}</div>
                    ) : (
                      <div className="text-[#62C38E] font-medium">{previewText}</div>
                    )}
                    <div className="text-[11px] text-[#9CA3AF]">
                      PF2e Transfer Fee (10% of {activeVaultRune?.priceGp ?? 0} gp):{' '}
                      <span className="font-mono font-bold text-[#E5B85C]">{formatGpAmount(feeGp)}</span>{' '}
                      · Treasury: <span className="font-mono text-[#F3F4F6]">{formatGpAmount(treasuryGp)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(blockReason) || !activeVaultRune}
                    onClick={handleExecuteRuneTransfer}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[36px] rounded-lg bg-[#D4A24C] hover:bg-[#E5B85C] disabled:opacity-40 text-[#11141B] text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <Hammer className="w-3.5 h-3.5" />
                    <span>Etch Rune ({formatGpAmount(feeGp)})</span>
                  </button>
                </div>
              </div>
            );
          })()
        )}

        {/* Mode 2: PC Weapon <-> PC Weapon */}
        {runeMode === 'weapon' && (() => {
          const srcPot = runeSrcWeapon ? getWeaponPotencyTier(runeSrcWeapon) : 0;
          const srcStr = runeSrcWeapon ? getWeaponStrikingTier(runeSrcWeapon) : 0;
          const dstPot = runeDstWeapon ? getWeaponPotencyTier(runeDstWeapon) : 0;
          const dstStr = runeDstWeapon ? getWeaponStrikingTier(runeDstWeapon) : 0;
          const srcTier = runeWeaponKind === 'weapon_potency' ? srcPot : srcStr;
          const dstTier = runeWeaponKind === 'weapon_potency' ? dstPot : dstStr;
          const highestTier = Math.max(srcTier, dstTier) as 0 | 1 | 2 | 3;
          const spec = highestTier > 0 ? FUNDAMENTAL_RUNE_SPECS[runeWeaponKind][highestTier as 1 | 2 | 3] : null;
          const feeGp = spec?.transferCostGp ?? 0;

          let blockReason: string | null = null;
          let previewText = '';
          if (!runeSrcPc || !runeSrcWeapon || !runeDstPc || !runeDstWeapon) {
            blockReason = 'Select source and target weapons.';
          } else if (runeSrcPc.id === runeDstPc.id && runeSrcWeapon.id === runeDstWeapon.id) {
            blockReason = 'Choose two different weapons.';
          } else if (srcTier === 0) {
            blockReason = `${runeSrcWeapon.name} has no ${runeWeaponKind === 'weapon_potency' ? 'Potency' : 'Striking'} rune to move.`;
          } else if (srcTier === dstTier) {
            blockReason = 'Both weapons carry the same rune tier.';
          } else if (treasuryGp < feeGp) {
            blockReason = `Need ${formatGpAmount(feeGp)} in Treasury.`;
          } else if (spec) {
            const nextSrcPot = (runeWeaponKind === 'weapon_potency' ? dstPot : srcPot) as 0 | 1 | 2 | 3;
            const nextSrcStr = (runeWeaponKind === 'weapon_striking' ? dstStr : srcStr) as 0 | 1 | 2 | 3;
            const nextDstPot = (runeWeaponKind === 'weapon_potency' ? srcPot : dstPot) as 0 | 1 | 2 | 3;
            const nextDstStr = (runeWeaponKind === 'weapon_striking' ? srcStr : dstStr) as 0 | 1 | 2 | 3;
            const nextSrcName = formatWeaponNameWithRunes(runeSrcWeapon.name, nextSrcPot, nextSrcStr);
            const nextDstName = formatWeaponNameWithRunes(runeDstWeapon.name, nextDstPot, nextDstStr);
            previewText = `${dstTier > 0 ? 'Swap' : 'Move'} ${spec.name}: ${runeSrcPc.name} → ${nextSrcName} · ${runeDstPc.name} → ${nextDstName}`;
          }

          return (
            <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Source Weapon</span>
                  <div className="flex gap-1.5">
                    <select
                      value={runeSrcPc?.id ?? ''}
                      onChange={(e) => {
                        const nextPc = activeParty.find((p) => p.id === e.target.value);
                        setRuneSrcPcId(e.target.value);
                        setRuneSrcWeaponId(nextPc?.weapons[0]?.id ?? '');
                        setRuneNotice(null);
                      }}
                      className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {activeParty.map((pc) => (
                        <option key={pc.id} value={pc.id}>
                          {pc.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={runeSrcWeapon?.id ?? ''}
                      onChange={(e) => {
                        setRuneSrcWeaponId(e.target.value);
                        setRuneNotice(null);
                      }}
                      className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {(runeSrcPc?.weapons ?? []).map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Fundamental Rune</span>
                  <select
                    value={runeWeaponKind}
                    onChange={(e) => {
                      setRuneWeaponKind(e.target.value as 'weapon_potency' | 'weapon_striking');
                      setRuneNotice(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                  >
                    <option value="weapon_potency">
                      Weapon Potency (Source: {srcPot > 0 ? `+${srcPot}` : 'None'})
                    </option>
                    <option value="weapon_striking">
                      Striking (Source: {srcStr === 3 ? 'Major' : srcStr === 2 ? 'Greater' : srcStr === 1 ? 'Striking' : 'None'})
                    </option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Target Weapon</span>
                  <div className="flex gap-1.5">
                    <select
                      value={runeDstPc?.id ?? ''}
                      onChange={(e) => {
                        const nextPc = activeParty.find((p) => p.id === e.target.value);
                        setRuneDstPcId(e.target.value);
                        setRuneDstWeaponId(nextPc?.weapons[0]?.id ?? '');
                        setRuneNotice(null);
                      }}
                      className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {activeParty.map((pc) => (
                        <option key={pc.id} value={pc.id}>
                          {pc.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={runeDstWeapon?.id ?? ''}
                      onChange={(e) => {
                        setRuneDstWeaponId(e.target.value);
                        setRuneNotice(null);
                      }}
                      className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {(runeDstPc?.weapons ?? []).map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-white/5">
                <div className="space-y-0.5">
                  {blockReason ? (
                    <div className="text-[#E26A66] font-medium">{blockReason}</div>
                  ) : (
                    <div className="text-[#62C38E] font-medium">{previewText}</div>
                  )}
                  <div className="text-[11px] text-[#9CA3AF]">
                    PF2e Transfer Fee:{' '}
                    <span className="font-mono font-bold text-[#E5B85C]">
                      {spec ? formatGpAmount(feeGp) : '—'}
                    </span>{' '}
                    · Treasury: <span className="font-mono text-[#F3F4F6]">{formatGpAmount(treasuryGp)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(blockReason) || !spec}
                  onClick={handleExecuteRuneTransfer}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[36px] rounded-lg bg-[#D4A24C] hover:bg-[#E5B85C] disabled:opacity-40 text-[#11141B] text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>{dstTier > 0 ? 'Swap Runes' : 'Transfer Rune'}{spec ? ` (${formatGpAmount(feeGp)})` : ''}</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* Mode 3: PC Armor <-> PC Armor */}
        {runeMode === 'armor' && (() => {
          const srcPot = runeSrcPc ? getArmorPotencyTier(runeSrcPc) : 0;
          const srcRes = runeSrcPc ? getArmorResilientTier(runeSrcPc) : 0;
          const dstPot = runeDstPc ? getArmorPotencyTier(runeDstPc) : 0;
          const dstRes = runeDstPc ? getArmorResilientTier(runeDstPc) : 0;
          const srcTier = runeArmorKind === 'armor_potency' ? srcPot : srcRes;
          const dstTier = runeArmorKind === 'armor_potency' ? dstPot : dstRes;
          const highestTier = Math.max(srcTier, dstTier) as 0 | 1 | 2 | 3;
          const spec = highestTier > 0 ? FUNDAMENTAL_RUNE_SPECS[runeArmorKind][highestTier as 1 | 2 | 3] : null;
          const feeGp = spec?.transferCostGp ?? 0;

          let blockReason: string | null = null;
          let previewText = '';
          if (!runeSrcPc || !runeDstPc) {
            blockReason = 'Select source and target squad members.';
          } else if (runeSrcPc.id === runeDstPc.id) {
            blockReason = 'Choose two different squad members.';
          } else if (srcTier === 0) {
            blockReason = `${runeSrcPc.name}’s armor has no ${runeArmorKind === 'armor_potency' ? 'Armor Potency' : 'Resilient'} rune.`;
          } else if (srcTier === dstTier) {
            blockReason = 'Both characters carry the same armor rune tier.';
          } else if (treasuryGp < feeGp) {
            blockReason = `Need ${formatGpAmount(feeGp)} in Treasury.`;
          } else if (spec) {
            if (runeArmorKind === 'armor_potency') {
              previewText = `${dstTier > 0 ? 'Swap' : 'Move'} ${spec.name}: ${runeSrcPc.name} AC ${runeSrcPc.ac} → ${runeSrcPc.ac + (dstPot - srcPot)} · ${runeDstPc.name} AC ${runeDstPc.ac} → ${runeDstPc.ac + (srcPot - dstPot)}`;
            } else {
              previewText = `${dstTier > 0 ? 'Swap' : 'Move'} ${spec.name}: ${runeSrcPc.name} Saves ${formatMod(dstRes - srcRes)} · ${runeDstPc.name} Saves ${formatMod(srcRes - dstRes)}`;
            }
          }

          return (
            <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Source Armor</span>
                  <select
                    value={runeSrcPc?.id ?? ''}
                    onChange={(e) => {
                      setRuneSrcPcId(e.target.value);
                      setRuneNotice(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                  >
                    {activeParty.map((pc) => (
                      <option key={pc.id} value={pc.id}>
                        {pc.name} (AC {pc.ac}, Pot +{getArmorPotencyTier(pc)}, Res +{getArmorResilientTier(pc)})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Armor Rune</span>
                  <select
                    value={runeArmorKind}
                    onChange={(e) => {
                      setRuneArmorKind(e.target.value as 'armor_potency' | 'armor_resilient');
                      setRuneNotice(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                  >
                    <option value="armor_potency">
                      Armor Potency (Source: {srcPot > 0 ? `+${srcPot}` : 'None'})
                    </option>
                    <option value="armor_resilient">
                      Resilient (Source: {srcRes === 3 ? 'Major' : srcRes === 2 ? 'Greater' : srcRes === 1 ? 'Resilient' : 'None'})
                    </option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Target Armor</span>
                  <select
                    value={runeDstPc?.id ?? ''}
                    onChange={(e) => {
                      setRuneDstPcId(e.target.value);
                      setRuneNotice(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                  >
                    {activeParty.map((pc) => (
                      <option key={pc.id} value={pc.id}>
                        {pc.name} (AC {pc.ac}, Pot +{getArmorPotencyTier(pc)}, Res +{getArmorResilientTier(pc)})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-white/5">
                <div className="space-y-0.5">
                  {blockReason ? (
                    <div className="text-[#E26A66] font-medium">{blockReason}</div>
                  ) : (
                    <div className="text-[#62C38E] font-medium">{previewText}</div>
                  )}
                  <div className="text-[11px] text-[#9CA3AF]">
                    PF2e Transfer Fee:{' '}
                    <span className="font-mono font-bold text-[#E5B85C]">
                      {spec ? formatGpAmount(feeGp) : '—'}
                    </span>{' '}
                    · Treasury: <span className="font-mono text-[#F3F4F6]">{formatGpAmount(treasuryGp)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(blockReason) || !spec}
                  onClick={handleExecuteRuneTransfer}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[36px] rounded-lg bg-[#D4A24C] hover:bg-[#E5B85C] disabled:opacity-40 text-[#11141B] text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>{dstTier > 0 ? 'Swap Runes' : 'Transfer Rune'}{spec ? ` (${formatGpAmount(feeGp)})` : ''}</span>
                </button>
              </div>
            </div>
          );
        })()}

        {runeNotice && (
          <div
            role="status"
            className={`rounded-lg px-3 py-2 text-xs font-medium border ${
              runeNotice.ok
                ? 'bg-[#62C38E]/10 border-[#62C38E]/30 text-[#62C38E]'
                : 'bg-[#E26A66]/10 border-[#E26A66]/30 text-[#E26A66]'
            }`}
          >
            {runeNotice.text}
          </div>
        )}
      </section>
    </div>
  );
};

/* =========================================================================
   3. CHRONICLE ARCHIVE, WORLD FLAGS & PORTABLE CAMPAIGN BACKUPS
   ========================================================================= */

interface ChronicleSavesPanelProps {
  campaign: CampaignState;
  activeParty: CharacterSheet[];
  onRestoreCampaignBackup: (restored: CampaignState) => void;
}

export const ChronicleSavesPanel: React.FC<ChronicleSavesPanelProps> = ({
  campaign,
  activeParty,
  onRestoreCampaignBackup,
}) => {
  const { longPressProps } = useInspect();
  const [expandedSessionIdx, setExpandedSessionIdx] = useState<number | null>(
    campaign.completedSessions.length > 0 ? campaign.completedSessions.length - 1 : null
  );
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [copiedParty, setCopiedParty] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreCandidate, setRestoreCandidate] = useState<CampaignState | null>(null);

  const handleDownloadBackup = () => {
    const json = buildCampaignBackupJson(campaign);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `wayfinder-campaign-backup-${stamp}.json`,
      json,
      'application/json;charset=utf-8'
    );
    setBackupNotice('Full campaign backup downloaded.');
    setTimeout(() => setBackupNotice(null), 3500);
  };

  const handleUploadBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseCampaignBackupJson(String(reader.result ?? ''));
        setRestoreCandidate(parsed);
      } catch (err) {
        setRestoreError(err instanceof Error ? err.message : 'Invalid backup file.');
        setRestoreCandidate(null);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!restoreCandidate) return;
    onRestoreCampaignBackup(restoreCandidate);
    setRestoreCandidate(null);
    setBackupNotice('Campaign backup restored successfully.');
    setTimeout(() => setBackupNotice(null), 4000);
  };

  const handleCopyHandoff = () => {
    const packet = buildChatHandoffPacket(campaign);
    navigator.clipboard?.writeText(packet);
    setCopiedHandoff(true);
    setTimeout(() => setCopiedHandoff(false), 2500);
  };

  const handleCopyParty = () => {
    const dossier = buildOpeningPartyExportPacket(activeParty, campaign.campaignTitle);
    navigator.clipboard?.writeText(dossier);
    setCopiedParty(true);
    setTimeout(() => setCopiedParty(false), 2500);
  };

  const flagEntries = campaign.worldFlags.filter((flag) => !isChoiceFlag(flag)).map((flag) => describeWorldFlag(flag));

  return (
    <div className="space-y-4">
      {/* 1. Portable Campaign Save Backup & Next-Session Handoff */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <HardDriveDownload className="w-4 h-4 text-[#D4A24C]" />
              <span>Campaign Save Backup &amp; Restore</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Export this campaign (roster, treasury, vault, world flags, NPCs, imported sessions, and Chronicles). For all slots and in-progress expeditions, use the device backup at the top of the Lodge.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Campaign (.json)</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-[#F3F4F6] text-xs font-semibold cursor-pointer">
              <HardDriveUpload className="w-3.5 h-3.5 text-[#D4A24C]" />
              <span>Restore Save (.json)</span>
              <input type="file" accept=".json,application/json" onChange={handleUploadBackup} className="hidden" />
            </label>
          </div>

          {backupNotice && (
            <div className="text-xs text-[#62C38E] bg-[#62C38E]/10 border border-[#62C38E]/30 rounded px-3 py-1.5">
              {backupNotice}
            </div>
          )}
          {restoreError && (
            <div className="text-xs text-[#E26A66] bg-[#E26A66]/10 border border-[#E26A66]/30 rounded px-3 py-1.5">
              {restoreError}
            </div>
          )}

          {restoreCandidate && (
            <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/45 p-3 space-y-2 text-xs">
              <div className="font-semibold text-[#E5B85C]">
                Ready to Restore: {restoreCandidate.campaignTitle}
              </div>
              <div className="text-[#B4BAC6] tabular-nums">
                Act {restoreCandidate.currentAct} · {restoreCandidate.completedSessions.length} Completed Sessions ·{' '}
                {restoreCandidate.roster.length} Agents · {formatGpAmount(restoreCandidate.treasuryGp ?? 24)} Treasury
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  className="px-3.5 py-1.5 min-h-[34px] rounded bg-[#62C38E] text-[#11141B] font-semibold cursor-pointer"
                >
                  Confirm Restore
                </button>
                <button
                  type="button"
                  onClick={() => setRestoreCandidate(null)}
                  className="px-3 py-1.5 min-h-[34px] rounded bg-white/10 text-[#D1D5DB] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Next-Session Handoff & Party Export */}
        <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4A24C]" />
              <span>Next-Session Handoff &amp; Party Export</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Generates a complete Markdown handoff packet including your party hooks, treasury, vault loot, earned consequences, and next roadmap chapter.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyHandoff}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#11141B] hover:bg-white/5 border border-[#D4A24C]/45 text-[#E5B85C] text-xs font-semibold cursor-pointer"
            >
              {copiedHandoff ? <Check className="w-3.5 h-3.5 text-[#62C38E]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedHandoff ? 'Handoff Packet Copied' : 'Copy Next-Session Handoff'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyParty}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-[#F3F4F6] text-xs font-medium cursor-pointer"
            >
              {copiedParty ? <Check className="w-3.5 h-3.5 text-[#62C38E]" /> : <Copy className="w-3.5 h-3.5 text-[#D4A24C]" />}
              <span>{copiedParty ? 'Party Copied' : 'Copy Party Dossier'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'wayfinder-party-export.json',
                  buildPartyJsonExport(activeParty),
                  'application/json;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-[#B4BAC6] text-xs font-medium cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Party .json</span>
            </button>
          </div>
        </section>
      </div>

      {/* 2. World State & Consequence Ledger */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Flag className="w-4 h-4 text-[#D4A24C]" />
              <span>World State &amp; Campaign Consequences ({flagEntries.length})</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Key alliances, discoveries, and decisions recorded in your Chronicle that shape future chapters.
            </p>
          </div>
        </div>

        {flagEntries.length === 0 ? (
          <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 text-xs text-[#9CA3AF]">
            No world consequences recorded yet. Complete scenes and sessions to log lasting campaign choices here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {flagEntries.map((entry) => (
              <div
                key={entry.flag}
                {...longPressProps(() => ({
                  title: entry.title,
                  subtitle: `Campaign Consequence · ${entry.category.toUpperCase()}`,
                  badge: entry.flag,
                  accent: entry.category === 'relic' ? 'purple' : entry.category === 'combat' ? 'red' : 'gold',
                  sections: [
                    { heading: 'What Happened', body: entry.summary },
                    { heading: 'Future Campaign Ripple', body: entry.rippleEffect },
                  ],
                }))}
                className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F3F4F6]">{entry.title}</span>
                  <span className="text-[11px] uppercase tracking-wider text-[#E5B85C] shrink-0">
                    {entry.category}
                  </span>
                </div>
                <p className="text-[#B4BAC6] leading-snug">{entry.summary}</p>
                <p className="text-[11px] text-[#62C38E] leading-snug">Ripple: {entry.rippleEffect}</p>
              </div>
            ))}
          </div>
        )}
        <div className="pt-1 space-y-2">
          <h4 className="text-xs uppercase tracking-wider text-[#8FD9AE] font-semibold">
            Role-Play Choices ({(campaign.choiceLog ?? []).length})
          </h4>
          <ChoiceChronicle
            records={campaign.choiceLog ?? []}
            showSession
            emptyText="No role-play choices yet. Decisions marked “Choice” in conversations and downtime are recorded here."
          />
        </div>
      </section>

      {/* 3. Completed Sessions Chronicle Archive */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
            <ScrollText className="w-4 h-4 text-[#D4A24C]" />
            <span>Completed Pathfinder Chronicles ({campaign.completedSessions.length})</span>
          </h3>
        </div>

        {campaign.completedSessions.length === 0 ? (
          <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 text-xs text-[#9CA3AF]">
            Your completed session debriefs, per-character XP/loot records, and skipped district leads will be archived here.
          </div>
        ) : (
          <div className="space-y-2.5">
            {campaign.completedSessions.map((rec, idx) => {
              const isOpen = expandedSessionIdx === idx;
              return (
                <div
                  key={`${rec.sessionId}-${idx}`}
                  className="rounded-lg bg-[#11141B] border border-white/10 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedSessionIdx(isOpen ? null : idx)}
                    className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-[#D4A24C] shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[#D4A24C] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-[#F3F4F6] truncate">
                          Session {rec.sessionNumber}: {rec.title}
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] truncate">
                          Squad: {rec.partyNames.join(', ')} · {new Date(rec.completedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] text-[#62C38E] font-medium shrink-0">
                      {rec.flagsEarned.length} Flags
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-1 border-t border-white/10 space-y-3 text-xs">
                      <p className="text-[#D1D5DB] leading-relaxed">{rec.chronicleSummary}</p>
                      {rec.trialMetrics && (
                        <div className="rounded-md bg-[#1A1F2B] border border-white/10 p-2.5 text-[#D1D5DB]">
                          <div className="font-semibold text-[#E5B85C]">Session-length trial · revision {rec.trialMetrics.schemaVersion}</div>
                          <div>{Math.round(rec.trialMetrics.activeSeconds / 60)} min active{rec.trialMetrics.timingPartial ? ' (partial timing)' : ''} · {rec.trialMetrics.earnedXp} earned XP · {rec.trialMetrics.combatsCompleted} combats · {rec.trialMetrics.bypassesCompleted} bypasses</div>
                          <div className="text-[#9CA3AF]">Local foreground estimate; excludes Lodge time, background time and prolonged inactivity.</div>
                        </div>
                      )}

                      {rec.perCharacterDeltas.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {rec.perCharacterDeltas.map((d) => (
                            <div
                              key={d.characterId}
                              className="rounded bg-[#1A1F2B] border border-white/5 p-2.5 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#F3F4F6]">{d.characterName}</span>
                                <span className="font-mono text-[#62C38E] tabular-nums">
                                  +{d.xpGained} XP · +{d.goldGained} gp
                                </span>
                              </div>
                              <div className="text-[11px] text-[#9CA3AF]">
                                Loot: {d.lootClaimed.length ? d.lootClaimed.join(', ') : 'None'}
                              </div>
                              <div className="text-[11px] text-[#9CA3AF]">
                                Rep: {d.reputationChange}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {rec.skippedLeads.length > 0 && (
                        <div className="text-[11px] text-[#E5B85C] flex items-start gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>Unvisited Leads (Future Ripple Hooks): {rec.skippedLeads.join(' · ')}</span>
                        </div>
                      )}

                      {rec.adjudicationNotes.length > 0 && (
                        <div className="space-y-0.5 text-[11px] text-[#9CA3AF]">
                          <div className="font-semibold text-[#D1D5DB]">Table Rulings:</div>
                          {rec.adjudicationNotes.map((n, i) => (
                            <div key={i}>• {n}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
