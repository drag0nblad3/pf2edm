import {StoryText} from './StoryText';
import React, { useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronRight, Copy, Download, FileJson, Flag, HardDriveDownload, HardDriveUpload, ScrollText, Sparkles } from 'lucide-react';
import { isChoiceFlag } from '../lib/storyChoices';
import { ChoiceChronicle } from './ChoiceChronicle';
import { CampaignState, CharacterSheet } from '../types/pf2e';
import { describeCampaignFlag } from '../data/campaigns/definitions';
import { buildCampaignBackupJson, formatGpAmount, parseCampaignBackupJson } from '../lib/campaignEngine';
import { buildChatHandoffPacket, buildOpeningPartyExportPacket, buildPartyJsonExport, downloadTextFile } from '../lib/handoffPacket';
import { useInspect } from './InspectOverlay';
import { DeviceBackup, type DeviceBackupControls } from './DeviceBackup';

/* =========================================================================
   3. CHRONICLE ARCHIVE, WORLD FLAGS & PORTABLE CAMPAIGN BACKUPS
   ========================================================================= */

interface ChronicleSavesPanelProps {
  backup: DeviceBackupControls;
  campaign: CampaignState;
  activeParty: CharacterSheet[];
  onRestoreCampaignBackup: (restored: CampaignState) => void;
}

export const ChronicleSavesPanel: React.FC<ChronicleSavesPanelProps> = ({
  backup,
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

  const flagEntries = campaign.worldFlags.filter((flag) => !isChoiceFlag(flag)).map((flag) => describeCampaignFlag(campaign, flag));

  return (
    <div className="space-y-4">
      {/* 1. World State & Consequence Ledger */}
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

      {/* 2. Completed Sessions Chronicle Archive */}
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
                      <p className="text-[#D1D5DB] leading-relaxed"><StoryText text={rec.chronicleSummary}/></p>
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

      {/* 3. Portable Campaign Save Backup & Next-Session Handoff */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <HardDriveDownload className="w-4 h-4 text-[#D4A24C]" />
              <span>Campaign Save Backup &amp; Restore</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Export this campaign (roster, treasury, vault, world flags, NPCs, imported sessions, and Chronicles). The device backup covers every playthrough and any expedition in progress.
            </p>
          </div>
          <DeviceBackup backup={backup}/>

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
    </div>
  );
};
