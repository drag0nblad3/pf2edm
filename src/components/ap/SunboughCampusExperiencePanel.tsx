import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Feather,
  GraduationCap,
  HeartHandshake,
  MessageSquareQuote,
  Pin,
  Sparkles,
  Users,
} from 'lucide-react';
import type { CampaignState, CharacterSheet } from '../../types/pf2e';
import { BOOK3_TEACHER_ARCS } from '../../data/campaigns/sunbough/academia';
import {
  COURTYARD_NOTICES,
  DEFAULT_TERM_BEATS,
  FIELD_PARTNER_SPECS,
  HOUSE_APPROACH_SPECS,
  KAFIRA_MYSTERY_THREADS,
  TALL_TALES_ROUNDS,
  deriveSunboughCampaignPhase,
  ensureEthos,
  getSunboughSeason,
} from '../../data/campaigns/sunbough/campusRuntime';
import type {
  Book3TeacherArcId,
  SunboughApState,
  SunboughMentorshipStyle,
} from '../../data/campaigns/sunbough/types';

interface SunboughCampusExperiencePanelProps {
  readonly campaign: CampaignState;
  readonly apState: SunboughApState;
  readonly partyList: readonly CharacterSheet[];
  readonly selectedPc?: CharacterSheet;
  readonly onDispatchAction: (
    subsystemId: string,
    action: { readonly type: string; readonly [key: string]: unknown },
  ) => void;
}

const ETHOS_LABELS = [
  { key: 'peacemaker' as const, label: 'Peacemaker', hint: 'At 3+: −1 DC on nonlethal/calm objectives' },
  { key: 'archivist' as const, label: 'Archivist', hint: 'Uncovers library & mystery threads' },
  { key: 'protector' as const, label: 'Protector', hint: 'Steadies Nantambu & Spire defenses' },
  { key: 'trickster' as const, label: 'Trickster', hint: 'Clever pranks & Tall Tails flair' },
];

export const SunboughCampusExperiencePanel: React.FC<SunboughCampusExperiencePanelProps> = ({
  campaign,
  apState,
  partyList,
  selectedPc,
  onDispatchAction,
}) => {
  const [inscriptionDraft, setInscriptionDraft] = useState('');
  const [taleTitle, setTaleTitle] = useState('The Teapot That Caught the Monsoon');
  const [taleStep, setTaleStep] = useState<number>(0);
  const [taleLines, setTaleLines] = useState<string[]>([]);
  const [taleEnthusiasm, setTaleEnthusiasm] = useState<number>(0);
  const [showYearbook, setShowYearbook] = useState<boolean>(false);

  const worldFlagSet = useMemo(() => new Set(campaign.worldFlags ?? []), [campaign.worldFlags]);
  const phase = useMemo(
    () => deriveSunboughCampaignPhase(campaign.worldFlags ?? [], campaign.completedSessions.length, apState),
    [campaign.worldFlags, campaign.completedSessions.length, apState],
  );
  const season = useMemo(() => getSunboughSeason(apState.academicMonth), [apState.academicMonth]);
  const ethos = useMemo(() => ensureEthos(apState), [apState]);

  const termBeats = apState.termBeatsRemaining ?? DEFAULT_TERM_BEATS;
  const resolvedNotices = useMemo(() => new Set(apState.resolvedNoticeIds ?? []), [apState.resolvedNoticeIds]);
  const activeNotices = useMemo(
    () =>
      COURTYARD_NOTICES.filter(
        (n) => phase.bookNumber >= n.minBook && phase.bookNumber <= n.maxBook && !resolvedNotices.has(n.id),
      ).slice(0, 3),
    [phase.bookNumber, resolvedNotices],
  );

  const unlockedPartners = useMemo(
    () => FIELD_PARTNER_SPECS.filter((p) => apState.peers[p.peerId]?.advantageUnlocked),
    [apState.peers],
  );
  const activePartner = FIELD_PARTNER_SPECS.find((p) => p.peerId === apState.activeFieldPartnerId);
  const activeApproach = HOUSE_APPROACH_SPECS.find((h) => h.branch === apState.activeHouseApproach);

  const pcId = selectedPc?.id ?? partyList[0]?.id;
  const pcRec = pcId ? apState.characters[pcId] : undefined;
  const pcInscriptions = pcId ? (apState.maskInscriptions?.[pcId] ?? []) : [];

  const pinnedClues = KAFIRA_MYSTERY_THREADS.filter((t) => worldFlagSet.has(t.flag));
  const yearbook = apState.yearbookEntries ?? [];
  const tallTales = apState.tallTalesChronicle ?? [];

  return (
    <div className="space-y-4">
      {/* Phase, Season, Term Beats & Magaambyan Ethos Banner */}
      <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#D49226]">
              <GraduationCap className="w-4 h-4" />
              <span>{phase.rankTitle}</span>
              <span className="text-[#314239]">·</span>
              <span className="text-[#40B584]">{season.name} (Year {apState.academicYear}, Month {apState.academicMonth})</span>
            </div>
            <p className="text-xs text-[#C8D3CC] italic">{season.vignette}</p>
            <p className="text-[11px] text-[#8FA197]">Cohort Status: {phase.peerCohortStatus}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="rounded-lg border border-[#314239] bg-[#141A17] px-3 py-1.5 text-right">
              <div className="text-[10px] uppercase tracking-wider text-[#8FA197]">Term Beats</div>
              <div className="text-sm font-bold text-[#D49226] tabular-nums">
                {termBeats} / {DEFAULT_TERM_BEATS}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowYearbook((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#314239] bg-[#233029] hover:border-[#D49226] text-xs font-medium text-[#F4F1E8] cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#D49226]" />
              <span>Yearbook ({yearbook.length})</span>
            </button>
          </div>
        </div>

        {/* Magaambyan Ethos Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t border-[#314239]/70">
          {ETHOS_LABELS.map((item) => (
            <div
              key={item.key}
              title={item.hint}
              className="rounded-lg bg-[#141A17] border border-[#314239]/80 px-2.5 py-1.5 flex items-center justify-between"
            >
              <div>
                <div className="text-[11px] font-semibold text-[#F4F1E8]">{item.label}</div>
                <div className="text-[10px] text-[#8FA197] truncate max-w-[150px]">{item.hint}</div>
              </div>
              <span className="text-sm font-bold text-[#40B584] tabular-nums ml-2">{ethos[item.key]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Collapsible Living Yearbook Spread */}
      {showYearbook && (
        <div className="rounded-xl bg-[#19221D] border border-[#D49226]/40 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#D49226] inline-flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" />
              Magaambya Living Yearbook
            </h3>
            <span className="text-[11px] text-[#A8B5AD]">Recorded each time a Term Month turns</span>
          </div>
          {yearbook.length === 0 ? (
            <p className="text-xs text-[#A8B5AD]">
              No seasons archived yet. Spend Term Beats and press <strong>Advance Month</strong> to seal your first seasonal spread.
            </p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {yearbook.map((entry) => (
                <div key={entry.id} className="rounded-lg bg-[#141A17] border border-[#314239] p-3 space-y-1">
                  <div className="text-xs font-bold text-[#F4F1E8]">{entry.headline}</div>
                  <div className="text-[10px] text-[#40B584]">{entry.season}</div>
                  <ul className="text-[11px] text-[#C8D3CC] list-disc pl-4 space-y-0.5">
                    {entry.highlights.map((h, idx) => (
                      <li key={idx}>{h}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Five-House Approach & Field Partner Two-Column Tactical Tabletop Prep */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Five-House Approach Lens */}
        <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#F4F1E8] inline-flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[#D49226]" />
              Five-House Opening Approach
            </h3>
            {activeApproach && (
              <button
                type="button"
                onClick={() => onDispatchAction('campus-life', { type: 'SET_HOUSE_APPROACH', branch: undefined })}
                className="text-[11px] text-[#A8B5AD] hover:text-[#F4F1E8] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <p className="text-xs text-[#A8B5AD]">
            Frame your next session or Nantambu commission through a House’s philosophy — projected live into opening encounters.
          </p>
          <div className="grid gap-1.5">
            {HOUSE_APPROACH_SPECS.map((house) => {
              const selected = apState.activeHouseApproach === house.branch;
              return (
                <button
                  key={house.branch}
                  type="button"
                  onClick={() =>
                    onDispatchAction('campus-life', {
                      type: 'SET_HOUSE_APPROACH',
                      branch: selected ? undefined : house.branch,
                    })
                  }
                  className={`text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#1E7F5C]/25 border-[#40B584] text-[#F4F1E8]'
                      : 'bg-[#141A17] border-[#314239] hover:border-[#40B584]/60 text-[#C8D3CC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {house.name} <span className="text-[#D49226] font-normal">· {house.virtue}</span>
                    </span>
                    {selected && <span className="text-[10px] font-bold text-[#40B584]">ACTIVE</span>}
                  </div>
                  <div className="text-[11px] text-[#8FA197] mt-0.5">{house.tacticalSummary}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Field Partner (Spire Classmate) Slot */}
        <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#F4F1E8] inline-flex items-center gap-1.5">
              <HeartHandshake className="w-4 h-4 text-[#40B584]" />
              Field Partner (Spire Classmate)
            </h3>
            {activePartner && (
              <button
                type="button"
                onClick={() => onDispatchAction('campus-life', { type: 'SET_FIELD_PARTNER', peerId: undefined })}
                className="text-[11px] text-[#A8B5AD] hover:text-[#F4F1E8] cursor-pointer"
              >
                Leave on campus
              </button>
            )}
          </div>
          <p className="text-xs text-[#A8B5AD]">
            Invite any Friendly or higher Spire peer to accompany the cohort, granting their signature 1-action Combat Assist.
          </p>

          {activePartner && (
            <div className="rounded-lg border border-[#40B584]/60 bg-[#1E7F5C]/15 p-3 space-y-1">
              <div className="text-xs font-bold text-[#40B584]">{activePartner.name} — {activePartner.powerName}</div>
              <div className="text-xs text-[#F4F1E8] italic">{activePartner.banter}</div>
              <div className="text-[11px] text-[#C8D3CC]">{activePartner.summary}</div>
            </div>
          )}

          {unlockedPartners.length === 0 ? (
            <div className="rounded-lg bg-[#141A17] border border-[#314239] p-3 text-xs text-[#A8B5AD]">
              Befriend a classmate via the <strong>Courtyard Notice Board</strong> below or the <strong>Dormitory Peers</strong> tab to invite them as your Field Partner.
            </div>
          ) : (
            <div className="grid gap-1.5 max-h-56 overflow-y-auto pr-1">
              {unlockedPartners.map((partner) => {
                const selected = apState.activeFieldPartnerId === partner.peerId;
                return (
                  <button
                    key={partner.peerId}
                    type="button"
                    onClick={() =>
                      onDispatchAction('campus-life', {
                        type: 'SET_FIELD_PARTNER',
                        peerId: selected ? undefined : partner.peerId,
                      })
                    }
                    className={`text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#1E7F5C]/25 border-[#40B584]'
                        : 'bg-[#141A17] border-[#314239] hover:border-[#40B584]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#F4F1E8]">{partner.name}</span>
                      <span className="text-[10px] text-[#D49226]">{partner.powerName}</span>
                    </div>
                    <div className="text-[11px] text-[#8FA197] mt-0.5">{partner.summary}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Courtyard Notice Board (Ephemeral 1-Scene Seasonal Vignettes) */}
      <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#F4F1E8] inline-flex items-center gap-1.5">
            <Pin className="w-4 h-4 text-[#D49226]" />
            Courtyard Notice Board · {season.name}
          </h3>
          <span className="text-[11px] text-[#A8B5AD]">
            Each notice spends 1 Term Beat ({termBeats} left) · shapes Ethos, Peer Bonds & Cross-Book Clues
          </span>
        </div>

        {activeNotices.length === 0 ? (
          <p className="text-xs text-[#A8B5AD]">
            All notices for this stage of the campaign have been answered. Advance the academic calendar or begin the next Book to see new campus dispatches.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {activeNotices.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-[#141A17] border border-[#314239] p-3 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#F4F1E8]">{item.title}</div>
                  <div className="text-[10px] text-[#D49226]">{item.postedBy}</div>
                  <p className="text-xs text-[#C8D3CC] leading-relaxed">{item.prompt}</p>
                </div>
                <div className="space-y-1.5 pt-2 border-t border-[#314239]/70">
                  {item.choices.map((choice) => (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={termBeats <= 0}
                      onClick={() =>
                        onDispatchAction('campus-life', {
                          type: 'RESOLVE_COURTYARD_NOTICE',
                          noticeId: item.id,
                          choiceId: choice.id,
                        })
                      }
                      className="w-full text-left rounded-md border border-[#314239] bg-[#1B241F] hover:border-[#40B584] disabled:opacity-45 px-2.5 py-1.5 text-[11px] text-[#F4F1E8] transition-colors cursor-pointer"
                    >
                      <div>{choice.label}</div>
                      <div className="text-[10px] text-[#40B584] mt-0.5">
                        +{choice.ethos} ethos{choice.peerId ? ' · Peer Bond ↑' : ''}{choice.worldFlag ? ' · Mystery Clue' : ''}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Book-Specific Interactive Form Shift */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Spirit Mask Story Inscriptions (Always Relevant Once Crafted) */}
        <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#F4F1E8] inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#D49226]" />
            Spirit Mask Memory Inscriptions
          </h3>
          {pcRec?.spiritMask ? (
            <div className="space-y-2.5">
              <div className="text-xs text-[#C8D3CC]">
                <strong>{selectedPc?.name ?? 'Scholar'}’s {pcRec.spiritMask.motif} Mask</strong> (Tier {pcRec.spiritMask.tier}) — projects live combat Resonance when unused.
              </div>
              {pcInscriptions.length > 0 && (
                <ul className="space-y-1 text-xs text-[#D49226] italic">
                  {pcInscriptions.map((line, i) => (
                    <li key={i} className="rounded bg-[#141A17] border border-[#314239] px-2.5 py-1">
                      “{line}”
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inscriptionDraft}
                  onChange={(e) => setInscriptionDraft(e.target.value)}
                  placeholder="e.g., Inlaid with river-glass from Asani’s Flooded Manor"
                  className="flex-1 rounded-lg bg-[#141A17] border border-[#314239] px-2.5 py-1.5 text-xs text-[#F4F1E8]"
                />
                <button
                  type="button"
                  disabled={!inscriptionDraft.trim() || !pcId}
                  onClick={() => {
                    if (!pcId || !inscriptionDraft.trim()) return;
                    onDispatchAction('campus-life', {
                      type: 'INSCRIBE_SPIRIT_MASK',
                      characterId: pcId,
                      inscription: inscriptionDraft.trim(),
                    });
                    setInscriptionDraft('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#D49226] hover:bg-[#E0A136] disabled:opacity-45 text-xs font-semibold text-[#141A17] cursor-pointer"
                >
                  Inscribe
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#A8B5AD]">
              Craft your personal Spirit Mask in the <strong>Mask Workshop</strong> tab to awaken live combat Resonance and record milestone inscriptions.
            </p>
          )}
        </div>

        {/* Book 2 Quiet Mystery Corkboard + Tall Tails Stage OR Book 3 Faculty Desk */}
        {phase.bookNumber >= 3 ? (
          <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#F4F1E8] inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#40B584]" />
              Faculty Desk · Mentorship Style (Book 3+)
            </h3>
            <p className="text-xs text-[#A8B5AD]">
              You’ve flipped from student to Lore-Speaker mentor. Choose how you guide your initiate cohort across each Teacher Life arc:
            </p>
            <div className="space-y-2">
              {BOOK3_TEACHER_ARCS.map((arc) => {
                const currentStyle = apState.studentMentorshipStyle?.[arc.id];
                return (
                  <div key={arc.id} className="rounded-lg bg-[#141A17] border border-[#314239] p-2.5 space-y-1.5">
                    <div className="text-xs font-semibold text-[#F4F1E8]">{arc.title}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['structured', 'creative', 'field'] as readonly SunboughMentorshipStyle[]).map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() =>
                            onDispatchAction('campus-life', {
                              type: 'SET_MENTORSHIP_STYLE',
                              arcId: arc.id as Book3TeacherArcId,
                              style,
                            })
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize cursor-pointer ${
                            currentStyle === style
                              ? 'bg-[#1E7F5C] text-[#F8FAF8]'
                              : 'bg-[#1B241F] border border-[#314239] text-[#A8B5AD] hover:text-[#F4F1E8]'
                          }`}
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#F4F1E8] inline-flex items-center gap-1.5">
              <MessageSquareQuote className="w-4 h-4 text-[#D49226]" />
              Tall Tails Pavilion Stage & Nantambu Rumor Board
            </h3>

            {/* Interactive 3-Round Tall Tails Stage */}
            {taleStep < TALL_TALES_ROUNDS.length ? (
              <div className="rounded-lg bg-[#141A17] border border-[#314239] p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#D49226]">{TALL_TALES_ROUNDS[taleStep].prompt}</span>
                  <span className="text-[#40B584] font-mono">Crowd: {taleEnthusiasm}</span>
                </div>
                <div className="space-y-1.5">
                  {TALL_TALES_ROUNDS[taleStep].options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setTaleLines((prev) => [...prev, opt.line]);
                        setTaleEnthusiasm((prev) => prev + opt.enthusiasmGain);
                        setTaleStep((prev) => prev + 1);
                      }}
                      className="w-full text-left rounded border border-[#314239] bg-[#1B241F] hover:border-[#D49226] px-2.5 py-1.5 text-xs text-[#F4F1E8] cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-[#141A17] border border-[#D49226]/50 p-3 space-y-2">
                <div className="text-xs font-bold text-[#D49226] inline-flex items-center gap-1.5">
                  <Feather className="w-3.5 h-3.5" />
                  Standing Ovation! (Enthusiasm {taleEnthusiasm})
                </div>
                <div className="space-y-1 text-xs text-[#F4F1E8] italic">
                  {taleLines.map((l, idx) => (
                    <p key={idx}>{l}</p>
                  ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={taleTitle}
                    onChange={(e) => setTaleTitle(e.target.value)}
                    className="flex-1 rounded bg-[#1B241F] border border-[#314239] px-2 py-1 text-xs text-[#F4F1E8]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onDispatchAction('campus-life', {
                        type: 'RECORD_TALL_TALE',
                        title: taleTitle,
                        enthusiasm: taleEnthusiasm,
                        storyLines: taleLines,
                      });
                      setTaleStep(0);
                      setTaleLines([]);
                      setTaleEnthusiasm(0);
                    }}
                    className="px-3 py-1 rounded bg-[#D49226] text-xs font-semibold text-[#141A17] cursor-pointer"
                  >
                    Save to Chronicle
                  </button>
                </div>
              </div>
            )}

            {/* Quiet Mystery Corkboard (Book 2 clues pinned automatically as commissions finish) */}
            <div className="space-y-1.5 pt-1 border-t border-[#314239]/70">
              <div className="text-[11px] font-semibold text-[#A8B5AD]">
                Nantambu Quiet Mystery Board ({pinnedClues.length} / {KAFIRA_MYSTERY_THREADS.length} threads pinned)
              </div>
              {pinnedClues.length === 0 ? (
                <p className="text-[11px] text-[#8FA197]">
                  Complete Nantambu civic commissions to pin unexplained canal sightings leading to Mayor Asani’s Flooded Manor.
                </p>
              ) : (
                <ul className="space-y-1">
                  {pinnedClues.map((clue) => (
                    <li key={clue.id} className="text-[11px] text-[#C8D3CC] rounded bg-[#141A17] border border-[#314239] px-2.5 py-1">
                      <strong className="text-[#40B584]">{clue.commissionTitle}:</strong> {clue.pinnedClue}
                    </li>
                  ))}
                </ul>
              )}
              {tallTales.length > 0 && (
                <div className="text-[10px] text-[#D49226]">
                  Archived Tall Tales: {tallTales.map((t) => `“${t.title}”`).join(', ')}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
