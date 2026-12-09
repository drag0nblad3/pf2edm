import { EquipmentCompendiumPanel } from './EquipmentCompendiumPanel';
import { BestiaryPanel } from './BestiaryPanel';
import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, ChevronRight, FileJson, Lock, MapPin, Play, Upload } from 'lucide-react';
import { DM_DIM_CLASS, DmTag, useDmMode } from '../lib/dmMode';
import { CampaignState, CharacterSheet, SessionModule, SessionValidationReport } from '../types/pf2e';
import { campaignRoadmap } from '../data/campaigns/definitions';
import { validateSessionModule } from '../lib/campaignEngine';
import { parseImportedSessionJson } from '../lib/handoffPacket';
import { formatSessionLevelLabel, validatePartyForSession } from '../lib/pf2eRules';
import { CHAPTER_BATTLEMAP_PREVIEWS } from '../data/tokenAssets';
import { useInspect } from './InspectOverlay';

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

  const arc = campaignRoadmap(campaign);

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
                  <span>Campaign Architecture · {arc.length} Acts</span>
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
                                disabled={!isActive&&(!gate?.valid||isCompleted||!!campaign.activeSessionId)}
                                onClick={() => onStartSession(linkedSession.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5" />
                                <span>
                                  {isActive ? 'Resume' : isCompleted ? 'Completed' : 'Launch'}
                                </span>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={activeParty.length !== 4||!!campaign.activeSessionId}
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
                        disabled={campaign.activeSessionId===s.id?false:!gate.valid||!!campaign.activeSessionId||campaign.completedSessions.some(r=>r.sessionNumber===s.sessionNumber)}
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
