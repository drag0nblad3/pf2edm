import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Download,
  FileJson,
  Map,
  ScrollText,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { formatSessionLevelLabel } from '../lib/pf2eRules';
import { NPC_PORTRAITS } from '../data/initialCampaign';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { DmOnly } from '../lib/dmMode';
import {
  ArcRoadmapPanel,
  ChronicleSavesPanel,
  DowntimeVaultPanel,
} from './CampaignFrameworkPanels';
import { CampaignHubNextSession } from './CampaignHubNextSession';
import type { DeviceBackupControls } from './DeviceBackup';
import type { CampaignHubViewContext, LodgeTab } from './CampaignHub';

export function CampaignHubWorkspace({context,backup}: {context:CampaignHubViewContext;backup:DeviceBackupControls}) {
  const { campaign, activeParty, onStartSession, onContinueToNextSession, onImportNextSession, onEarnIncome, onRecordDowntimeProject, onLevelUpCharacter, onSaveLevelDraft, onBuyLodgeSupply, onSellVaultItem, onAssignVaultItem, onPackVaultConsumable, onTransferRune, onLearnFormula, onRestoreCampaignBackup, lodgeTab, setLodgeTab, setSelectedSessionId, copiedPacket, copiedPartyExport, tokenPrepNotice, showImportSession, setShowImportSession, sessionJsonText, setSessionJsonText, importError, importPreview, showHandoffSection, setShowHandoffSection, showLedgerSection, setShowLedgerSection, showFactionsSection, setShowFactionsSection, showContactsSection, setShowContactsSection, longPressProps, pendingLevelCount, tokenStatus, handleCopyHandoff, handleCopyPartyExport, handleDownloadPartyMd, handleDownloadPartyJson, handlePrepareTokensClick, handlePreviewSessionImport, handleFileImport, handleConfirmImport, discoveredClues, hiddenClues } = context;
  return (<>
      
      <div className="space-y-3.5">
        <nav
          aria-label="Grand Lodge Campaign Sections"
          className="grid grid-cols-4 md:flex md:gap-1 border-b border-white/10"
        >
          {(
            [
              { id: 'desk', label: 'Expedition Desk', short: 'Next', icon: <Compass className="w-4 h-4 shrink-0" /> },
              { id: 'roadmap', label: 'Arc Roadmap', short: 'Roadmap', icon: <Map className="w-3.5 h-3.5 shrink-0" /> },
              {
                id: 'downtime',
                label: pendingLevelCount > 0 ? `Downtime & Vault (${pendingLevelCount}↑)` : 'Downtime & Vault',
                short: pendingLevelCount > 0 ? `Downtime ${pendingLevelCount}↑` : 'Downtime',
                icon: <Briefcase className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                id: 'chronicle',
                label: 'Chronicle & Saves', short: 'Chronicle',
                icon: <ScrollText className="w-3.5 h-3.5 shrink-0" />,
              },
            ] as Array<{ id: LodgeTab; label: string; short: string; icon: React.ReactNode }>
          ).map((tab) => {
            const active = lodgeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLodgeTab(tab.id)}
                aria-label={tab.label}
                className={`inline-flex max-md:flex-col items-center justify-center gap-0.5 md:gap-1.5 px-1 md:px-3.5 py-1.5 md:py-2.5 min-h-[44px] text-[11px] md:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#D4A24C] text-[#E5B85C]'
                    : 'border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {tab.icon}
                <span className="md:hidden">{tab.short}</span>
                <span className="max-md:hidden">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        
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

        
        {lodgeTab === 'downtime' && campaign.activeSessionId && <p className="rounded-lg bg-[#1F2636] p-4 text-sm">Finish the active expedition before using the Lodge treasury, downtime or leveling services. <button className="text-[#E5B85C] underline" onClick={()=>onStartSession(campaign.activeSessionId!)}>Resume expedition</button></p>}
        {lodgeTab === 'downtime' && !campaign.activeSessionId && (
          <DowntimeVaultPanel
            campaign={campaign}
            activeParty={activeParty}
            onEarnIncome={onEarnIncome}
            onRecordDowntimeProject={onRecordDowntimeProject}
            onLevelUpCharacter={onLevelUpCharacter}
            onSaveLevelDraft={onSaveLevelDraft}
            onBuyLodgeSupply={onBuyLodgeSupply}
            onSellVaultItem={onSellVaultItem}
            onAssignVaultItem={onAssignVaultItem}
            onPackVaultConsumable={onPackVaultConsumable}
            onTransferRune={onTransferRune}
            onLearnFormula={onLearnFormula}
          />
        )}

        
        {lodgeTab === 'chronicle' && (
          <ChronicleSavesPanel
            backup={backup}
            campaign={campaign}
            activeParty={activeParty}
            onRestoreCampaignBackup={onRestoreCampaignBackup}
          />
        )}

        
        {lodgeTab === 'desk' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            
            <div className="lg:col-span-7 space-y-3.5">
              
              <CampaignHubNextSession context={context}/>
              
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
                      <span>Handoff &amp; party export</span>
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

                  {tokenStatus && (
                    <div className="rounded-lg bg-[#11141B] border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="text-[#F3F4F6] font-medium tabular-nums">
                        Art for this session:{' '}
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

            
            <div className="lg:col-span-5 space-y-3.5">
              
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
                    <span>Clues &amp; field notes</span>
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
                    <span>Society factions</span>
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
