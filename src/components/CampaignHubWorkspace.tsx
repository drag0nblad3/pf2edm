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
import { ASSET_IMAGES, NPC_PORTRAITS } from '../data/initialCampaign';
import {
  EarnIncomeResult,
  type IncomeSkill,
  formatGpAmount,
  parseCampaignBackupJson,
  validateSessionModule,
} from '../lib/campaignEngine';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect, useInspect } from './InspectOverlay';
import { DmOnly } from '../lib/dmMode';
import {
  ArcRoadmapPanel,
  ChronicleSavesPanel,
  DowntimeVaultPanel,
} from './CampaignFrameworkPanels';
import type { CampaignHubViewContext, LodgeTab } from './CampaignHub';

export function CampaignHubWorkspace({context}: {context:CampaignHubViewContext}) {
  const { campaign, activeParty, onStartSession, onContinueToNextSession, onImportNextSession, onGoToRoster, onEarnIncome, onRecordDowntimeProject, onLevelUpCharacter, onBuyLodgeSupply, onSellVaultItem, onAssignVaultItem, onPackVaultConsumable, onTransferRune, onRestoreCampaignBackup, onSyncBlueprintsToLevel, lodgeTab, setLodgeTab, setSelectedSessionId, copiedPacket, copiedPartyExport, tokenPrepNotice, showImportSession, setShowImportSession, sessionJsonText, setSessionJsonText, importError, importPreview, showHandoffSection, setShowHandoffSection, showLedgerSection, setShowLedgerSection, showFactionsSection, setShowFactionsSection, showContactsSection, setShowContactsSection, longPressProps, treasuryGp, pendingLevelCount, completedSessionNums, nextRoadmapSession, activeSession, gate, tokenStatus, handleCopyHandoff, handleCopyPartyExport, handleDownloadPartyMd, handleDownloadPartyJson, handlePrepareTokensClick, handlePreviewSessionImport, handleFileImport, handleConfirmImport, discoveredClues, hiddenClues } = context;
  return (<>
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
        {lodgeTab === 'downtime' && campaign.activeSessionId && <p className="rounded-lg bg-[#1F2636] p-4 text-sm">Finish the active expedition before using the Lodge treasury, downtime or leveling services. <button className="text-[#E5B85C] underline" onClick={()=>onStartSession(campaign.activeSessionId!)}>Resume expedition</button></p>}
        {lodgeTab === 'downtime' && !campaign.activeSessionId && (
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
                            disabled={activeParty.length !== 4||!!campaign.activeSessionId}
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
                        disabled={campaign.activeSessionId===activeSession.id?false:!gate.valid||!!campaign.activeSessionId||completedSessionNums.has(activeSession.sessionNumber)}
                        onClick={() => onStartSession(activeSession.id)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-4 h-4" />
                        <span>
                          {campaign.activeSessionId === activeSession.id
                            ? `Resume Session ${activeSession.sessionNumber}`
                            : completedSessionNums.has(activeSession.sessionNumber)
                            ? `Completed Session ${activeSession.sessionNumber}`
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
                          disabled={activeParty.length !== 4||!!campaign.activeSessionId}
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
  </>);
}
