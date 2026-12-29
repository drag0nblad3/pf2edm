import React, { useMemo, useState } from 'react';
import { TapNotice } from '../Sheet';
import {
  BookOpen,
  Calendar,
  Clock,
  Compass,
  Crown,
  Dice5,
  Flag,
  Flame,
  Landmark,
  Play,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import type { CampaignState, CharacterSheet, SkillKey } from '../../types/pf2e';
import {
  ACADEMY_BRANCHES,
  BOOK3_TEACHER_ARCS,
  BRANCH_BENEFITS_BY_LEVEL,
  IXAMA_RELIC_SPECS,
  JULARA_FACTION_SPECS,
  PEER_STUDENTS,
  SACRIFICE_CLOCK_CAPTIVES,
  activeBranchAdvantages,
  branchCapForCharacter,
  computeJularaGarrisonCount,
  computeSacrificeBossTier,
  ensureBook3State,
  ensureCharacterAcademia,
  getKituvaRestorationTier,
  standardBranchDc,
} from '../../data/campaigns/sunbough/academia';
import {
  BOOK4_DELEGATES,
  BOOK4_DIGNITARIES,
  KIRUKA_MILESTONES,
  computeCityLawStatus,
  computeCombatRuseTier,
  computeTotalBook4Influence,
  computeWakenaPolicyTier,
  ensureBook4State,
} from '../../data/campaigns/sunbough/book4TempleCity';
import { ensureBook5State } from '../../data/campaigns/sunbough/book5RedHorizon';
import { ensureBook6State } from '../../data/campaigns/sunbough/book6Ancients';
import { SunboughBook5HorizonPanel } from './SunboughBook5HorizonPanel';
import { SunboughBook6AncientsPanel } from './SunboughBook6AncientsPanel';
import { SunboughCampusExperiencePanel } from './SunboughCampusExperiencePanel';
import { deriveSunboughCampaignPhase } from '../../data/campaigns/sunbough/campusRuntime';
import { QUARTERMASTER_OFFERS } from '../../data/campaigns/sunbough/quartermaster';
import { SUNBOUGH_AP_MODULE } from '../../data/campaigns/sunbough/module';
import {
  SUNBOUGH_BOOK2_MAPS,
  SUNBOUGH_BOOK3_MAPS,
  SUNBOUGH_BOOK4_MAPS,
  SUNBOUGH_MAPS,
} from '../../data/campaigns/sunbough/maps';
import type {
  AcademyBranchId,
  SunboughApState,
} from '../../data/campaigns/sunbough/types';
import { readApModuleState } from '../../lib/campaigns/apFramework/compiler';
import { formatGpAmount } from '../../lib/campaignEngine';
import { validatePartyForSession } from '../../lib/pf2eRules';

type CampusTab =
  | 'overview'
  | 'kafira'
  | 'expedition'
  | 'sun-temple'
  | 'red-horizon'
  | 'ancients'
  | 'academia'
  | 'peers'
  | 'masks';

interface CivicCommissionSpec {
  readonly id: string;
  readonly title: string;
  readonly ward: string;
  readonly chapterNum: 5 | 6;
  readonly flag: string;
  readonly bonusFlag?: string;
  readonly bonusLabel?: string;
}

const KAFIRA_CIVIC_COMMISSIONS: readonly CivicCommissionSpec[] = [
  {
    id: 'comm-alchemy-chase',
    title: 'Bazaar Smuggling Chase',
    ward: 'Trading Bazaar',
    chapterNum: 5,
    flag: 's5_alchemy_complete',
    bonusFlag: 's5_chase_caught_clean',
    bonusLabel: 'Clean Nonlethal Capture',
  },
  {
    id: 'comm-pottery-workshop',
    title: 'Ama’s Pottery Kiln Repair',
    ward: 'Clay-Canal Ward',
    chapterNum: 5,
    flag: 's5_workshop_repaired',
  },
  {
    id: 'comm-buskers',
    title: 'Canal Buskers & Extortionists',
    ward: 'Lantern Bridges',
    chapterNum: 5,
    flag: 's5_buskers_saved',
  },
  {
    id: 'comm-tall-tails',
    title: 'Tall Tails Storytelling Contest',
    ward: 'Story-Singers Pavilion',
    chapterNum: 5,
    flag: 's5_tall_tails_complete',
  },
  {
    id: 'comm-ghost-shed',
    title: 'Reth’s Haunted Canal Shed',
    ward: 'North Canal Bank',
    chapterNum: 5,
    flag: 's5_ghost_complete',
    bonusFlag: 's5_cinder_whisker_calmed',
    bonusLabel: 'Spirit Calmed Peacefully',
  },
  {
    id: 'comm-carnivorous-gardens',
    title: 'Carnivorous Gardens Pruning',
    ward: 'Botanical Ring',
    chapterNum: 5,
    flag: 's5_gardens_cleared',
  },
  {
    id: 'comm-furnace-forge',
    title: 'Furnace-Pot Uba’s Kiln',
    ward: 'Outer Forge Canal',
    chapterNum: 6,
    flag: 's6_forge_complete',
    bonusFlag: 's6_uba_resolved_peacefully',
    bonusLabel: 'Peaceful Surrender',
  },
  {
    id: 'comm-singing-falls',
    title: 'Singing Falls Drake Relocation',
    ward: 'Eastern Spillway',
    chapterNum: 6,
    flag: 's6_falls_complete',
    bonusFlag: 's6_drakes_relocated',
    bonusLabel: 'Drakes Relocated Alive',
  },
  {
    id: 'comm-thieves-marsh',
    title: 'Lady Frog-Foot’s Marsh Racket',
    ward: 'Thieves’ Marsh',
    chapterNum: 6,
    flag: 's6_swamp_complete',
    bonusFlag: 's6_kriki_redeemed',
    bonusLabel: 'Kriki Spared & Turned',
  },
  {
    id: 'comm-woodcarver',
    title: 'Woodcarver Gona’s Workshop',
    ward: 'Cedar-Craft Quay',
    chapterNum: 6,
    flag: 's6_woodcarver_saved',
  },
];

interface SunboughCampusHubProps {
  campaign: CampaignState;
  activeParty: CharacterSheet[];
  onGoToRoster: () => void;
  onStartSession: (sessionId: string) => void;
  onDispatchApAction: (
    subsystemId: string,
    action: { readonly type: string; readonly [key: string]: unknown },
  ) => { readonly ok: boolean; readonly message: string };
}

const rollD20 = () => Math.floor(Math.random() * 20) + 1;

function skillModifierFor(pc: CharacterSheet | undefined, skill: string): number {
  if (!pc) return 3;
  const entry = pc.skills[skill as SkillKey];
  if (entry && typeof entry.modifier === 'number') return entry.modifier;
  const loreHit = pc.lores?.find((l) => l.name.toLowerCase().includes(skill.toLowerCase()));
  if (loreHit && typeof loreHit.modifier === 'number') return loreHit.modifier;
  return pc.level + 2;
}

const SUGGESTED_MOTIFS = [
  'Sunbird',
  'River Leopard',
  'Weaver Spider',
  'Rain Frog',
  'Crown Crane',
  'Elephant Calf',
];

export const SunboughCampusHub: React.FC<SunboughCampusHubProps> = ({
  campaign,
  activeParty,
  onGoToRoster,
  onStartSession,
  onDispatchApAction,
}) => {
  const apState: SunboughApState | null = useMemo(
    () => readApModuleState(SUNBOUGH_AP_MODULE, campaign),
    [campaign],
  );
  const [tab, setTab] = useState<CampusTab>('overview');
  const [selectedPcId, setSelectedPcId] = useState<string>(
    activeParty[0]?.id ?? campaign.roster[0]?.id ?? '',
  );
  const [studyTrack, setStudyTrack] = useState<'primary' | 'secondary'>('primary');
  const [selectedSkill, setSelectedSkill] = useState<string>('arcana');
  const [maskMotif, setMaskMotif] = useState<string>('Sunbird');
  const [notice, setNotice] = useState<{ key: number; ok: boolean; text: string } | null>(null);
  const [mapImgFailed, setMapImgFailed] = useState<boolean>(false);
  const [canalMapImgFailed, setCanalMapImgFailed] = useState<boolean>(false);
  const [osiburaSecretGamble, setOsiburaSecretGamble] = useState<boolean>(false);
  const [mentionRebelsToTemba, setMentionRebelsToTemba] = useState<boolean>(false);
  const [showAllBookTabs, setShowAllBookTabs] = useState<boolean>(false);

  const partyList = activeParty.length > 0 ? activeParty : campaign.roster;
  const selectedPc =
    partyList.find((pc) => pc.id === selectedPcId) ?? partyList[0];

  if (!apState) {
    return (
      <section className="rounded-xl bg-[#1B241F] border border-[#314239] p-5 text-sm text-[#F4F1E8]">
        Sunbough Collegium state is initializing. Select or reload this playthrough to continue.
      </section>
    );
  }

  const pcRecord = selectedPc ? ensureCharacterAcademia(apState, selectedPc.id) : null;
  const activeBranchId: AcademyBranchId = pcRecord
    ? studyTrack === 'primary'
      ? pcRecord.primaryBranch
      : pcRecord.secondaryBranch
    : 'cascade-weavers';
  const activeBranch =
    ACADEMY_BRANCHES.find((b) => b.id === activeBranchId) ?? ACADEMY_BRANCHES[0];
  const activeBranchLevel = pcRecord
    ? studyTrack === 'primary'
      ? pcRecord.primaryLevel
      : pcRecord.secondaryLevel
    : 0;
  const activeBranchCap = selectedPc
    ? branchCapForCharacter(selectedPc.level, studyTrack)
    : 1;
  const activeDc = standardBranchDc(activeBranchLevel);
  const branchAdvantages = activeBranchAdvantages(apState, activeBranchId);
  const canCramNow = activeBranchCap - activeBranchLevel >= 2;
  const effectiveSkill = activeBranch.skills.includes(selectedSkill as SkillKey)
    ? selectedSkill
    : activeBranch.skills[0];
  const activeSkillMod = skillModifierFor(selectedPc, effectiveSkill);

  const runAction = (
    subsystemId: string,
    action: { readonly type: string; readonly [key: string]: unknown },
  ) => {
    const res = onDispatchApAction(subsystemId, action);
    setNotice((prior) => ({ key: (prior?.key ?? 0) + 1, ok: res.ok, text: res.message }));
  };

  const befriendedCount = Object.values(apState.peers).filter(
    (p) => p.advantageUnlocked,
  ).length;
  const masksCraftedCount = Object.values(apState.characters).filter((c) =>
    Boolean(c.spiritMask),
  ).length;

  const completedSessionNums = new Set(
    campaign.completedSessions.map((rec) => rec.sessionNumber),
  );
  const availableSessions =
    campaign.sessions.length > 0
      ? campaign.sessions
      : [...(SUNBOUGH_AP_MODULE.sessions ?? [])];
  const book1Sessions = availableSessions.filter((s) => s.sessionNumber <= 3);
  const book2Sessions = availableSessions.filter(
    (s) => s.sessionNumber >= 4 && s.sessionNumber <= 7,
  );
  const book3Sessions = availableSessions.filter(
    (s) => s.sessionNumber >= 8 && s.sessionNumber <= 11,
  );
  const book4Sessions = availableSessions.filter(
    (s) => s.sessionNumber >= 12 && s.sessionNumber <= 15,
  );
  const book5Sessions = availableSessions.filter(
    (s) => s.sessionNumber >= 16 && s.sessionNumber <= 19,
  );
  const book6Sessions = availableSessions.filter(
    (s) => s.sessionNumber >= 20 && s.sessionNumber <= 23,
  );
  const b3 = ensureBook3State(apState);
  const b4 = ensureBook4State(apState);
  const b5 = ensureBook5State(apState);
  const b6 = ensureBook6State(apState);
  const b4TotalInfluence = computeTotalBook4Influence(b4);
  const b4PolicyTier = computeWakenaPolicyTier(b4TotalInfluence);
  const b4RuseTier = computeCombatRuseTier(b4.combatRusePoints);
  const b4LawStatus = computeCityLawStatus(b4.cityLawStrikes);
  const kituvaTier = getKituvaRestorationTier(b3.kituvaRestorationPoints);
  const jularaGarrisonCount = computeJularaGarrisonCount(
    b3.jularaRecruitedFactions.length,
  );
  const sacrificeTier = computeSacrificeBossTier(b3.sacrificeClockHours);
  const worldFlags: Record<string, boolean | undefined> = Object.fromEntries(
    (campaign.worldFlags ?? []).map((flag) => [flag, true]),
  );
  const completedCommissions = KAFIRA_CIVIC_COMMISSIONS.filter((c) =>
    Boolean(worldFlags[c.flag]),
  ).length;
  const academicStandingLabel =
    b6.epilogueSealed || b6.sovereignMindPurged || worldFlags.sunbough_ap_complete
      ? 'Magical Paragon · Sun-Warrior'
      : b6.eggCrackedLevel20 || worldFlags.s22_level20_awakened
        ? 'Sun-Warrior (Level 20)'
        : b5.returnedToSunbough || b5.sovereignDefeated || worldFlags.s19_book5_complete
          ? 'Horizon Warden'
          : b4.dimariBroughtToSunbough || worldFlags.s15_book4_complete
            ? 'Golden Envoy'
            : b4.embassyCommissioned || worldFlags.s12_embassy_commissioned
              ? 'Sunbough Envoy'
              : b3.facultyInducted || worldFlags.s8_faculty_inducted
                ? 'Lore-Speaker Faculty'
                : worldFlags.s7_graduation_complete
                  ? 'Lore-Speaker'
                  : completedCommissions >= 6 || worldFlags.s5_all_commissions_done
                    ? 'Conversant'
                    : worldFlags.s4_ceremony_complete || completedSessionNums.has(3)
                      ? 'Attendant'
                      : 'Initiate';
  const nextPlayableSession =
    availableSessions.find((s) => s.id === campaign.activeSessionId) ??
    availableSessions.find((s) => !completedSessionNums.has(s.sessionNumber)) ??
    availableSessions[0];
  const nextSessionGate = nextPlayableSession
    ? validatePartyForSession(activeParty, nextPlayableSession.levelRange)
    : null;

  return (
    <section
      className="rounded-xl bg-[#141A17] border border-[#314239] text-[#F4F1E8] overflow-hidden"
      style={{
        fontFamily: SUNBOUGH_AP_MODULE.theme.typography.bodyFont,
      }}
    >
      {/* Campus Header */}
      <div className="bg-[#1B241F] border-b border-[#314239] px-5 py-5 md:px-6 md:py-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs text-[#D49226] font-medium">
              The Sunbough Collegium · {SUNBOUGH_AP_MODULE.subtitle}
            </div>
            <h2
              className="text-2xl md:text-3xl font-bold tracking-tight text-[#F4F1E8]"
              style={{ fontFamily: SUNBOUGH_AP_MODULE.theme.typography.displayFont }}
            >
              {campaign.partyName || campaign.campaignTitle}
            </h2>
            <p className="text-sm text-[#A8B5AD] leading-relaxed">
              Year {apState.academicYear}, Month {apState.academicMonth} · Mentor: {campaign.ventureCaptain} · Free Archetype: Druid or Wizard Multiclass
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {nextPlayableSession && (
              <button
                type="button"
                disabled={Boolean(nextSessionGate && !nextSessionGate.valid)}
                onClick={() => onStartSession(nextPlayableSession.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#D49226] hover:bg-[#E0A136] disabled:opacity-45 text-sm font-semibold text-[#141A17] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {campaign.activeSessionId === nextPlayableSession.id
                    ? `Resume Ch. ${nextPlayableSession.sessionNumber}`
                    : `Play Ch. ${nextPlayableSession.sessionNumber}`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onGoToRoster}
              className="px-4 py-2 min-h-[40px] rounded-lg border border-[#314239] bg-[#233029] hover:border-[#40B584] text-sm font-medium text-[#F4F1E8] transition-colors cursor-pointer whitespace-nowrap"
            >
              Manage Cohort
            </button>
            <button
              type="button"
              onClick={() =>
                runAction('campus-life', {
                  type: 'ADVANCE_TERM_MONTH',
                  partySize: Math.max(1, partyList.length),
                })
              }
              className="px-4 py-2 min-h-[40px] rounded-lg bg-[#1E7F5C] hover:bg-[#23936B] text-sm font-semibold text-[#F8FAF8] transition-colors cursor-pointer whitespace-nowrap"
            >
              Advance Month (+{apState.monthlyStipendGp * Math.max(1, partyList.length)} gp)
            </button>
          </div>
        </div>

        {/* Clean Unboxed Key Metrics Row */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-[#314239]/80 text-xs text-[#A8B5AD] tabular-nums">
          <span>
            Standing <strong className="text-[#40B584] ml-1">{academicStandingLabel}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Kafira Commissions <strong className="text-[#D49226] ml-1">{completedCommissions} / {KAFIRA_CIVIC_COMMISSIONS.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Cohort Treasury <strong className="text-[#F4F1E8] ml-1">{formatGpAmount(campaign.treasuryGp ?? 16)}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Quartermaster Credit <strong className="text-[#D49226] ml-1">{apState.quartermasterCreditGp} gp</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Befriended Peers <strong className="text-[#40B584] ml-1">{befriendedCount} / {PEER_STUDENTS.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Spirit Masks <strong className="text-[#F4F1E8] ml-1">{masksCraftedCount} / {Math.max(1, partyList.length)}</strong>
          </span>
        </div>

        {/* Functional Workspace Navigation Tabs (progressively unlocked by Book/Rank) */}
        {(() => {
          const phase = deriveSunboughCampaignPhase(
            campaign.worldFlags ?? [],
            campaign.completedSessions.length,
            apState,
          );
          const allTabs = [
            { id: 'overview' as const, label: 'Campus & Term', icon: Compass, minBook: 1 },
            { id: 'academia' as const, label: 'Academia Ledger', icon: BookOpen, minBook: 1 },
            { id: 'peers' as const, label: 'Dormitory Peers', icon: Users, minBook: 1 },
            { id: 'masks' as const, label: 'Mask Workshop', icon: Sparkles, minBook: 1 },
            { id: 'kafira' as const, label: 'Kafira Civic Board', icon: Landmark, minBook: 2 },
            { id: 'expedition' as const, label: 'Expedition & Julara', icon: Flag, minBook: 3 },
            { id: 'sun-temple' as const, label: 'Sun-Temple & Siege', icon: Sun, minBook: 4 },
            { id: 'red-horizon' as const, label: 'Red Horizon', icon: Flame, minBook: 5 },
            { id: 'ancients' as const, label: 'Sun-Warrior Finale', icon: Crown, minBook: 6 },
          ];
          const visibleTabs = showAllBookTabs
            ? allTabs
            : allTabs.filter((item) => item.minBook <= phase.bookNumber || tab === item.id);
          const hiddenCount = allTabs.length - visibleTabs.length;

          return (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#141A17] border border-[#314239]/80 w-fit">
                {visibleTabs.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#1E7F5C] text-[#F8FAF8]'
                          : 'text-[#A8B5AD] hover:text-[#F4F1E8]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              {(hiddenCount > 0 || showAllBookTabs) && (
                <button
                  type="button"
                  onClick={() => setShowAllBookTabs((v) => !v)}
                  className="px-2.5 py-1.5 rounded-md border border-[#314239] bg-[#141A17] hover:border-[#D49226] text-[11px] text-[#A8B5AD] hover:text-[#F4F1E8] cursor-pointer"
                >
                  {showAllBookTabs ? 'Focus Current Book' : `Show All Books (+${hiddenCount})`}
                </button>
              )}
            </div>
          );
        })()}
      </div>

      {/* Feedback Banner */}
      <TapNotice noticeKey={notice?.key} tone={notice?.ok ? 'ok' : 'warn'}>{notice?.text}</TapNotice>

      {/* Active Workspace Body */}
      <div className="p-5 md:p-6 space-y-6">
        {tab === 'overview' && (
          <div className="space-y-6">
            <SunboughCampusExperiencePanel
              campaign={campaign}
              apState={apState}
              partyList={partyList}
              selectedPc={selectedPc}
              onDispatchAction={runAction}
            />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Playable Book 1 & Book 2 Chapters, Roadmap & Quartermaster */}
            <div className="lg:col-span-7 space-y-6">
              {(
                [
                  {
                    heading: 'Book 1 · Kindled Lessons (Levels 1–4)',
                    sessions: book1Sessions,
                  },
                  {
                    heading: 'Book 2 · Voices on the Monsoon Wind (Levels 4–8)',
                    sessions: book2Sessions,
                  },
                  {
                    heading: 'Book 3 · Howl of the Endless Tempest (Levels 8–12)',
                    sessions: book3Sessions,
                  },
                  {
                    heading: 'Book 4 · Secrets of the Sun-Temple (Levels 12–15)',
                    sessions: book4Sessions,
                  },
                  {
                    heading: 'Book 5 · Doorway to the Red Horizon (Levels 15–18)',
                    sessions: book5Sessions,
                  },
                  {
                    heading: 'Book 6 · Shadows of the Sovereign Hive (Levels 18–20)',
                    sessions: book6Sessions,
                  },
                ] as const
              )
                .filter((group) => group.sessions.length > 0)
                .map((group) => (
                  <div key={group.heading} className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3
                        className="text-lg font-semibold text-[#F4F1E8]"
                        style={{ fontFamily: SUNBOUGH_AP_MODULE.theme.typography.displayFont }}
                      >
                        {group.heading}
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-[#A8B5AD]">
                        {group.sessions.length} chapters ready
                      </span>
                    </div>
                    <div className="space-y-3">
                      {group.sessions.map((session) => {
                        const done = completedSessionNums.has(session.sessionNumber);
                        const isActive = campaign.activeSessionId === session.id;
                        const gate = validatePartyForSession(activeParty, session.levelRange);
                        return (
                          <div
                            key={session.id}
                            className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                <span className="text-sm font-semibold text-[#F4F1E8]">
                                  Chapter {session.sessionNumber}: {session.title}
                                </span>
                                <span className="text-xs font-mono tabular-nums text-[#D49226]">
                                  Levels {session.levelRange.min}–{session.levelRange.max}
                                  {done ? ' · Completed' : isActive ? ' · In Progress' : ''}
                                </span>
                              </div>
                              <p className="text-xs text-[#A8B5AD] leading-relaxed">
                                {session.summary}
                              </p>
                              {!gate.valid && (
                                <p className="text-[11px] text-[#F4C874]">
                                  {gate.reasons[0]}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={!gate.valid}
                              onClick={() => onStartSession(session.id)}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-40 text-xs font-semibold text-[#F8FAF8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>
                                {isActive ? 'Resume Chapter' : done ? 'Replay Chapter' : 'Start Chapter'}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

              <div className="space-y-3">
                <h3
                  className="text-lg font-semibold text-[#F4F1E8]"
                  style={{ fontFamily: SUNBOUGH_AP_MODULE.theme.typography.displayFont }}
                >
                  Academic Progression Arc (Books 1–6)
                </h3>
                <div className="divide-y divide-[#314239] border-t border-b border-[#314239]">
                  {SUNBOUGH_AP_MODULE.roadmap.map((act) => (
                    <div key={act.actNumber} className="py-3.5 space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-[#F4F1E8]">
                          {act.title}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#D49226]">
                          {act.levelBand} · {act.region}
                        </span>
                      </div>
                      <p className="text-xs text-[#A8B5AD] leading-relaxed">{act.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3
                    className="text-lg font-semibold text-[#F4F1E8]"
                    style={{ fontFamily: SUNBOUGH_AP_MODULE.theme.typography.displayFont }}
                  >
                    Powder-Court Quartermaster
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[#D49226]">
                    {apState.quartermasterCreditGp} gp credit remaining
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {QUARTERMASTER_OFFERS.map((offer) => (
                    <div
                      key={offer.id}
                      className="rounded-lg bg-[#1B241F] border border-[#314239] p-3.5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-medium text-[#F4F1E8]">{offer.name}</span>
                          <span className="text-xs font-mono tabular-nums text-[#D49226] shrink-0">
                            {offer.costGp} gp
                          </span>
                        </div>
                        <p className="text-xs text-[#A8B5AD]">{offer.note}</p>
                      </div>
                      <button
                        type="button"
                        disabled={apState.quartermasterCreditGp < offer.costGp}
                        onClick={() =>
                          runAction('campus-life', {
                            type: 'SPEND_QUARTERMASTER_CREDIT',
                            offerId: offer.id,
                          })
                        }
                        className="px-3 py-2 min-h-[36px] rounded-md bg-[#233029] hover:bg-[#1E7F5C] disabled:opacity-40 text-xs font-medium text-[#F4F1E8] transition-colors cursor-pointer whitespace-nowrap self-start"
                      >
                        Requisition
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Bundled Island Campus Map & Academic Record */}
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F1E8]">
                    <Compass className="w-4 h-4 text-[#40B584]" />
                    <span>{SUNBOUGH_MAPS.campusOverview.label}</span>
                  </div>
                  <span className="text-[11px] font-mono text-[#A8B5AD]">Kafira River Island</span>
                </div>
                <div className="rounded-lg overflow-hidden border border-[#314239] bg-[#1B241F]">
                  {!mapImgFailed ? (
                    <img
                      src={SUNBOUGH_MAPS.campusOverview.url}
                      alt={SUNBOUGH_MAPS.campusOverview.label}
                      onError={() => setMapImgFailed(true)}
                      className="w-full aspect-[3/4] object-cover block"
                    />
                  ) : (
                    <div className="w-full aspect-[4/3] flex items-center justify-center p-6 text-center text-xs text-[#A8B5AD] bg-[#141A17]">
                      Campus map image pending asset restore.
                    </div>
                  )}
                  <div className="px-3.5 py-2.5 text-xs text-[#A8B5AD] leading-relaxed border-t border-[#314239]">
                    {SUNBOUGH_MAPS.campusOverview.summary}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F1E8]">
                  <ScrollText className="w-4 h-4 text-[#D49226]" />
                  <span>Academic Record</span>
                </div>
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] divide-y divide-[#314239]/70 max-h-[340px] overflow-y-auto">
                  {apState.log.map((entry) => (
                    <div key={entry.id} className="p-3.5 space-y-1">
                      <div className="text-[11px] font-mono tabular-nums text-[#A8B5AD]">
                        Month {entry.month} · {entry.category}
                        {entry.degree ? ` · ${entry.degree}` : ''}
                      </div>
                      <p className="text-xs text-[#F4F1E8] leading-relaxed">{entry.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          </div>
        )}

        {tab === 'kafira' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Rank Progression, 10 Civic Commissions Ledger & Book 2 Chapters */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3
                    className="text-lg font-semibold text-[#F4F1E8]"
                    style={{ fontFamily: SUNBOUGH_AP_MODULE.theme.typography.displayFont }}
                  >
                    Kafira Civic Service Board · Book 2
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[#D49226]">
                    {completedCommissions} / {KAFIRA_CIVIC_COMMISSIONS.length} commissions resolved
                  </span>
                </div>
                <p className="text-xs text-[#A8B5AD] leading-relaxed">
                  Attendants and Conversants serve Kafira’s canal wards in coordination with Captain Ayo’s Chime-Ringers. Nonlethal captures, peaceful settlements, and careful investigation ripple directly into the Flooded Manor finale.
                </p>
              </div>

              {/* Clean Standing Ladder */}
              <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-2">
                <div className="text-xs font-medium text-[#A8B5AD]">Collegium Rank Progression</div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs tabular-nums">
                  {(
                    [
                      { label: 'Attendant', reached: Boolean(worldFlags.s4_ceremony_complete) || completedSessionNums.has(3) || completedSessionNums.has(4) },
                      { label: 'Conversant', reached: completedCommissions >= 6 || Boolean(worldFlags.s5_all_commissions_done) || completedSessionNums.has(5) },
                      { label: 'Lore-Speaker', reached: Boolean(worldFlags.s7_graduation_complete) || completedSessionNums.has(7) },
                    ] as const
                  ).map((step, idx) => (
                    <React.Fragment key={step.label}>
                      {idx > 0 && <span aria-hidden="true" className="text-[#77877D]">·</span>}
                      <span className={step.reached ? 'text-[#40B584] font-semibold' : 'text-[#77877D]'}>
                        {step.label} ({step.reached ? 'Earned' : 'Pending'})
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* 10 Civic Commissions Checklist */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#F4F1E8]">
                    Ten Municipal Commissions (Chapters 5–6)
                  </h4>
                  <span className="text-[11px] font-mono text-[#A8B5AD]">
                    Tracked automatically from narrative flags
                  </span>
                </div>
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] divide-y divide-[#314239]/70">
                  {KAFIRA_CIVIC_COMMISSIONS.map((comm) => {
                    const done = Boolean(worldFlags[comm.flag]);
                    const bonusEarned = Boolean(comm.bonusFlag && worldFlags[comm.bonusFlag]);
                    return (
                      <div
                        key={comm.id}
                        className="px-4 py-3 flex flex-wrap items-baseline justify-between gap-2"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-xs font-semibold text-[#F4F1E8]">
                            {comm.title}
                          </div>
                          <div className="text-[11px] text-[#A8B5AD] tabular-nums">
                            {comm.ward} · Chapter {comm.chapterNum}
                            {bonusEarned && comm.bonusLabel ? ` · ${comm.bonusLabel}` : ''}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono shrink-0 ${
                            done ? 'text-[#40B584]' : 'text-[#77877D]'
                          }`}
                        >
                          {done ? 'Resolved' : 'Open'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Book 2 Quick Launch Strip */}
              {book2Sessions.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-semibold text-[#F4F1E8]">
                    Voices on the Monsoon Wind · Chapters 4–7
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {book2Sessions.map((session) => {
                      const done = completedSessionNums.has(session.sessionNumber);
                      const isActive = campaign.activeSessionId === session.id;
                      const gate = validatePartyForSession(activeParty, session.levelRange);
                      return (
                        <div
                          key={session.id}
                          className="rounded-lg bg-[#1B241F] border border-[#314239] p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="text-xs font-semibold text-[#F4F1E8]">
                              Ch. {session.sessionNumber}: {session.title}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-[#D49226]">
                              Levels {session.levelRange.min}–{session.levelRange.max}
                              {done ? ' · Completed' : isActive ? ' · In Progress' : ''}
                            </div>
                            {!gate.valid && (
                              <div className="text-[11px] text-[#F4C874]">{gate.reasons[0]}</div>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!gate.valid}
                            onClick={() => onStartSession(session.id)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-md bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-40 text-xs font-semibold text-[#F8FAF8] cursor-pointer whitespace-nowrap self-start"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>
                              {isActive ? 'Resume' : done ? 'Replay' : 'Launch'}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Kafira Ring-Canal Overview Map & Key Civic Outcomes */}
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F1E8]">
                    <Landmark className="w-4 h-4 text-[#D49226]" />
                    <span>{SUNBOUGH_BOOK2_MAPS.canalCityOverview.label}</span>
                  </div>
                  <span className="text-[11px] font-mono text-[#A8B5AD]">Ring-Canal Wards</span>
                </div>
                <div className="rounded-lg overflow-hidden border border-[#314239] bg-[#1B241F]">
                  {!canalMapImgFailed ? (
                    <img
                      src={SUNBOUGH_BOOK2_MAPS.canalCityOverview.url}
                      alt={SUNBOUGH_BOOK2_MAPS.canalCityOverview.label}
                      referrerPolicy="no-referrer"
                      onError={() => setCanalMapImgFailed(true)}
                      className="w-full aspect-[4/3] object-cover block"
                    />
                  ) : (
                    <div className="w-full aspect-[4/3] flex items-center justify-center p-6 text-center text-xs text-[#A8B5AD] bg-[#141A17]">
                      Kafira canal map pending asset restore.
                    </div>
                  )}
                  <div className="px-3.5 py-2.5 text-xs text-[#A8B5AD] leading-relaxed border-t border-[#314239]">
                    {SUNBOUGH_BOOK2_MAPS.canalCityOverview.summary}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-2.5">
                <div className="text-xs font-semibold text-[#F4F1E8]">
                  Book 2 Major Milestones
                </div>
                <div className="divide-y divide-[#314239]/70 text-xs">
                  {(
                    [
                      { flag: 's4_ceremony_complete', label: 'Attendant Charter & Menagerie Recovery' },
                      { flag: 's6_woodcarver_saved', label: 'Serpent-Cult Ambush Exposed at Gona’s' },
                      { flag: 's7_salathar_defeated', label: 'Mayor Asani Rescued · Salathar Defeated' },
                      { flag: 's7_koride_resolved', label: 'Instructor Koride’s Caustic Egg Settled' },
                      { flag: 's7_graduation_complete', label: 'Lore-Speaker Graduation (Level 8)' },
                    ] as const
                  ).map((m) => (
                    <div key={m.flag} className="py-2 flex items-baseline justify-between gap-3">
                      <span className="text-[#C7D1CB]">{m.label}</span>
                      <span
                        className={`text-[11px] font-mono shrink-0 ${
                          worldFlags[m.flag] ? 'text-[#40B584]' : 'text-[#77877D]'
                        }`}
                      >
                        {worldFlags[m.flag] ? 'Complete' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'academia' && selectedPc && pcRecord && (
          <div className="space-y-6">
            {/* Character Selector Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#314239]">
              <div className="flex flex-wrap items-center gap-2">
                {partyList.map((pc) => {
                  const active = pc.id === selectedPc.id;
                  return (
                    <button
                      key={pc.id}
                      type="button"
                      onClick={() => setSelectedPcId(pc.id)}
                      className={`px-3.5 py-2 min-h-[38px] rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#1E7F5C] border-[#1E7F5C] text-[#F8FAF8]'
                          : 'bg-[#1B241F] border-[#314239] text-[#A8B5AD] hover:text-[#F4F1E8]'
                      }`}
                    >
                      {pc.name} · L{pc.level}
                    </button>
                  );
                })}
              </div>

              <div className="text-xs text-[#A8B5AD] tabular-nums">
                Rank: <strong className="text-[#F4F1E8] capitalize">{pcRecord.rank}</strong> · Perquisite:{' '}
                <strong className={pcRecord.perquisiteCompleted ? 'text-[#40B584]' : 'text-[#D49226]'}>
                  {pcRecord.perquisiteCompleted ? 'Complete' : 'Pending'}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Branch Enrollment & Study/Cram Controls */}
              <div className="lg:col-span-7 space-y-5">
                {/* Primary & Secondary Branch Pickers */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5 text-xs">
                    <span className="text-[#A8B5AD] font-medium">
                      Primary Branch (Level {pcRecord.primaryLevel}/{branchCapForCharacter(selectedPc.level, 'primary')}
                      {pcRecord.primaryStarred ? ' ★ overflow banked' : ''})
                    </span>
                    <select
                      value={pcRecord.primaryBranch}
                      onChange={(e) => {
                        const nextPrimary = e.target.value as AcademyBranchId;
                        const fallbackSecondary =
                          nextPrimary === pcRecord.secondaryBranch
                            ? ACADEMY_BRANCHES.find((b) => b.id !== nextPrimary)!.id
                            : pcRecord.secondaryBranch;
                        runAction('academia', {
                          type: 'ENROLL_BRANCHES',
                          characterId: selectedPc.id,
                          primaryBranch: nextPrimary,
                          secondaryBranch: fallbackSecondary,
                        });
                      }}
                      className="w-full px-3 py-2.5 min-h-[40px] rounded-lg bg-[#1B241F] border border-[#314239] text-sm text-[#F4F1E8]"
                    >
                      {ACADEMY_BRANCHES.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.virtue})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5 text-xs">
                    <span className="text-[#A8B5AD] font-medium">
                      Secondary Branch (Level {pcRecord.secondaryLevel}/{branchCapForCharacter(selectedPc.level, 'secondary')}
                      {pcRecord.secondaryStarred ? ' ★ overflow banked' : ''})
                    </span>
                    <select
                      value={pcRecord.secondaryBranch}
                      onChange={(e) => {
                        const nextSecondary = e.target.value as AcademyBranchId;
                        const fallbackPrimary =
                          nextSecondary === pcRecord.primaryBranch
                            ? ACADEMY_BRANCHES.find((b) => b.id !== nextSecondary)!.id
                            : pcRecord.primaryBranch;
                        runAction('academia', {
                          type: 'ENROLL_BRANCHES',
                          characterId: selectedPc.id,
                          primaryBranch: fallbackPrimary,
                          secondaryBranch: nextSecondary,
                        });
                      }}
                      className="w-full px-3 py-2.5 min-h-[40px] rounded-lg bg-[#1B241F] border border-[#314239] text-sm text-[#F4F1E8]"
                    >
                      {ACADEMY_BRANCHES.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.virtue})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Study / Cram Action Panel */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <h4 className="text-sm font-semibold text-[#F4F1E8]">
                        Semester Study &amp; Exam Desk
                      </h4>
                      <p className="text-xs text-[#A8B5AD] tabular-nums">
                        {activeBranch.name} · Branch Level {activeBranchLevel} (Cap {activeBranchCap}) · Standard DC {activeDc}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-md bg-[#141A17] border border-[#314239]">
                      {(['primary', 'secondary'] as const).map((trk) => (
                        <button
                          key={trk}
                          type="button"
                          onClick={() => setStudyTrack(trk)}
                          className={`px-3 py-1.5 rounded text-xs font-medium capitalize cursor-pointer whitespace-nowrap ${
                            studyTrack === trk
                              ? 'bg-[#1E7F5C] text-[#F8FAF8]'
                              : 'text-[#A8B5AD] hover:text-[#F4F1E8]'
                          }`}
                        >
                          {trk}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Skill Selector */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#A8B5AD]">Branch Skill:</span>
                    {activeBranch.skills.map((sk) => {
                      const mod = skillModifierFor(selectedPc, sk);
                      const picked = effectiveSkill === sk;
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => setSelectedSkill(sk)}
                          className={`px-3 py-1.5 min-h-[34px] rounded-md border font-mono tabular-nums capitalize cursor-pointer whitespace-nowrap ${
                            picked
                              ? 'bg-[#233029] border-[#40B584] text-[#F4F1E8]'
                              : 'bg-[#141A17] border-[#314239] text-[#A8B5AD]'
                          }`}
                        >
                          {sk} {mod >= 0 ? `+${mod}` : mod}
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Peer Classroom Advantages */}
                  <div className="text-xs text-[#A8B5AD] space-y-1">
                    <div className="font-medium text-[#F4F1E8]">Active Classroom Advantages</div>
                    {branchAdvantages.length > 0 ? (
                      branchAdvantages.map((peer) => (
                        <div key={peer.id} className="text-[#40B584]">
                          {peer.name} · {peer.advantageLabel}
                        </div>
                      ))
                    ) : (
                      <div>Befriend a {activeBranch.name} peer in Dormitory Peers to unlock exam advantages.</div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#314239]">
                    <button
                      type="button"
                      onClick={() => {
                        const firstRoll = rollD20();
                        const hasFortune = branchAdvantages.some(
                          (p) => p.advantage.kind === 'study-fortune-reroll',
                        );
                        const secondRoll = hasFortune ? rollD20() : undefined;
                        const rerollD20 =
                          typeof secondRoll === 'number' && secondRoll > firstRoll
                            ? secondRoll
                            : undefined;
                        runAction('academia', {
                          type: 'STUDY',
                          characterId: selectedPc.id,
                          track: studyTrack,
                          skill: effectiveSkill,
                          d20: firstRoll,
                          modifier: activeSkillMod,
                          characterLevel: selectedPc.level,
                          ...(rerollD20 ? { rerollD20 } : {}),
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#1E7F5C] hover:bg-[#23936B] text-xs font-semibold text-[#F8FAF8] cursor-pointer whitespace-nowrap"
                    >
                      <Dice5 className="w-4 h-4" />
                      <span>{pcRecord.remedialSkipNext ? 'Complete Remedial Study' : 'Study'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!canCramNow}
                      onClick={() => {
                        const extra = branchAdvantages.some(
                          (p) => p.advantage.kind === 'extra-cram-study',
                        );
                        const rolls = extra
                          ? [rollD20(), rollD20(), rollD20()]
                          : [rollD20(), rollD20()];
                        runAction('academia', {
                          type: 'CRAM',
                          characterId: selectedPc.id,
                          track: studyTrack,
                          skill: effectiveSkill,
                          rolls,
                          modifier: activeSkillMod,
                          characterLevel: selectedPc.level,
                        });
                      }}
                      className="px-4 py-2 min-h-[40px] rounded-lg border border-[#D49226]/60 bg-[#D49226]/10 hover:bg-[#D49226]/20 disabled:opacity-40 text-xs font-semibold text-[#F4C874] cursor-pointer whitespace-nowrap"
                    >
                      Cram ({branchAdvantages.some((p) => p.advantage.kind === 'extra-cram-study') ? '3' : '2'} Checks)
                    </button>

                    {!pcRecord.perquisiteCompleted && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction('academia', {
                            type: 'COMPLETE_PERQUISITE',
                            characterId: selectedPc.id,
                          })
                        }
                        className="px-3.5 py-2 min-h-[40px] rounded-lg border border-[#314239] bg-[#233029] hover:border-[#40B584] text-xs font-medium text-[#F4F1E8] cursor-pointer whitespace-nowrap"
                      >
                        Mark Perquisite Complete
                      </button>
                    )}

                    {(pcRecord.primaryStarred || pcRecord.secondaryStarred) && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction('academia', {
                            type: 'APPLY_LEVEL_UP_STAR_OVERFLOW',
                            characterId: selectedPc.id,
                            newCharacterLevel: selectedPc.level,
                          })
                        }
                        className="px-3.5 py-2 min-h-[40px] rounded-lg border border-[#40B584]/60 bg-[#1E7F5C]/15 text-xs font-medium text-[#AEE8CD] cursor-pointer whitespace-nowrap"
                      >
                        Apply ★ Overflow
                      </button>
                    )}

                    {pcRecord.cramFatiguePending && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction('academia', {
                            type: 'ROLL_DAILY_CRAM_FATIGUE',
                            characterId: selectedPc.id,
                            flatCheckD20: rollD20(),
                          })
                        }
                        className="px-3.5 py-2 min-h-[40px] rounded-lg border border-[#D95B52]/60 bg-[#D95B52]/15 text-xs font-medium text-[#F6B4AE] cursor-pointer whitespace-nowrap"
                      >
                        Roll Cram Fatigue (DC 8)
                      </button>
                    )}
                  </div>

                  {pcRecord.cramFatiguedToday && (
                    <div className="text-xs font-medium text-[#F6B4AE]">
                      Fatigued Today · Failed DC 8 Cram Flat Check (take normal Study next term to clear).
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Deterministic Level 1–20 Branch Benefits Schedule */}
              <div className="lg:col-span-5 space-y-3">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Branch Benefits Schedule (Levels 1–20)
                </h4>
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] divide-y divide-[#314239]/70 max-h-[420px] overflow-y-auto">
                  {BRANCH_BENEFITS_BY_LEVEL.map((tier) => {
                    const unlocked =
                      Math.max(pcRecord.primaryLevel, pcRecord.secondaryLevel) >= tier.level &&
                      (tier.level !== 3 || pcRecord.perquisiteCompleted);
                    return (
                      <div key={tier.level} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-[#F4F1E8] tabular-nums">
                            Level {tier.level} · {tier.title}
                          </div>
                          <div className="text-[11px] text-[#A8B5AD] leading-snug">
                            {tier.summary}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono shrink-0 ${
                            unlocked ? 'text-[#40B584]' : 'text-[#77877D]'
                          }`}
                        >
                          {unlocked ? 'Earned' : 'Locked'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'peers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3
                  className="text-lg font-semibold text-[#F4F1E8]"
                  style={{ fontFamily: SUNBOUGH_AP_MODULE.theme.typography.displayFont }}
                >
                  Spire Dormitory Peers (9 Classmates)
                </h3>
                <p className="text-xs text-[#A8B5AD]">
                  Befriending classmates unlocks their mechanical Classroom Advantage during Study/Cram and grants access to uncommon Specialty Magic.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#40B584]">
                {befriendedCount} of {PEER_STUDENTS.length} befriended
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {PEER_STUDENTS.map((peer) => {
                const bond = apState.peers[peer.id];
                const branch = ACADEMY_BRANCHES.find((b) => b.id === peer.branch);
                const favorDone = bond?.completedFavorIds.includes(peer.campusFavor.id);
                const helperMod = skillModifierFor(selectedPc, peer.campusFavor.skill);

                return (
                  <div
                    key={peer.id}
                    className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="space-y-0.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <h4 className="text-sm font-semibold text-[#F4F1E8]">{peer.name}</h4>
                          <span
                            className={`text-xs font-medium ${
                              bond?.advantageUnlocked ? 'text-[#40B584]' : 'text-[#A8B5AD]'
                            }`}
                          >
                            {bond?.attitude ?? 'Indifferent'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#A8B5AD]">
                          {peer.ancestryLabel} · {peer.roleLabel} · {branch?.name}
                        </div>
                      </div>

                      <p className="text-xs text-[#C7D1CB] leading-relaxed">{peer.summary}</p>

                      <div className="pt-2 border-t border-[#314239]/80 space-y-1.5 text-xs">
                        <div>
                          <span className="text-[#A8B5AD]">Classroom Advantage: </span>
                          <span className={bond?.advantageUnlocked ? 'text-[#40B584]' : 'text-[#F4F1E8]'}>
                            {peer.advantageLabel}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#A8B5AD]">Specialty Unlock: </span>
                          <span className={bond?.specialtyUnlocked ? 'text-[#D49226]' : 'text-[#A8B5AD]'}>
                            {peer.specialtyUnlock.name} ({peer.specialtyUnlock.kind})
                            {bond?.specialtyUnlocked ? ' · Unlocked' : ' · Requires Friendly'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#314239]/80">
                      <button
                        type="button"
                        disabled={favorDone}
                        onClick={() =>
                          runAction('peer-bonds', {
                            type: 'COMPLETE_PEER_FAVOR',
                            peerId: peer.id,
                            characterName: selectedPc?.name ?? 'Scholar',
                            d20: rollD20(),
                            modifier: helperMod,
                          })
                        }
                        className="px-3 py-2 min-h-[36px] rounded-md bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-45 text-xs font-semibold text-[#F8FAF8] cursor-pointer whitespace-nowrap"
                      >
                        {favorDone
                          ? 'Favor Complete'
                          : `Run Favor (${peer.campusFavor.skill} DC ${peer.campusFavor.dc})`}
                      </button>

                      <button
                        type="button"
                        disabled={bond?.attitude === 'Close Ally'}
                        onClick={() =>
                          runAction('peer-bonds', {
                            type: 'IMPROVE_PEER_ATTITUDE',
                            peerId: peer.id,
                          })
                        }
                        className="px-3 py-2 min-h-[36px] rounded-md border border-[#314239] bg-[#233029] hover:border-[#D49226] disabled:opacity-40 text-xs font-medium text-[#F4F1E8] cursor-pointer whitespace-nowrap"
                      >
                        Build Bond
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'masks' && selectedPc && pcRecord && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-4">
              <div className="space-y-1">
                <h3
                  className="text-lg font-semibold text-[#F4F1E8]"
                  style={{ fontFamily: SUNBOUGH_AP_MODULE.theme.typography.displayFont }}
                >
                  First Masking Ceremony Workshop
                </h3>
                <p className="text-xs text-[#A8B5AD] leading-relaxed">
                  Each initiate carves and attunes a symbolic animal or spirit mask representing their magical promise—evolving across Books 1 through 6.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {partyList.map((pc) => (
                  <button
                    key={pc.id}
                    type="button"
                    onClick={() => setSelectedPcId(pc.id)}
                    className={`px-3 py-1.5 min-h-[36px] rounded-md border text-xs font-medium cursor-pointer whitespace-nowrap ${
                      pc.id === selectedPc.id
                        ? 'bg-[#1E7F5C] border-[#1E7F5C] text-[#F8FAF8]'
                        : 'bg-[#1B241F] border-[#314239] text-[#A8B5AD]'
                    }`}
                  >
                    {pc.name}
                  </button>
                ))}
              </div>

              <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-4">
                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#A8B5AD] font-medium">Spirit / Animal Motif</span>
                  <input
                    type="text"
                    value={maskMotif}
                    onChange={(e) => setMaskMotif(e.target.value)}
                    placeholder="e.g. Sunbird, River Leopard, Weaver Spider..."
                    className="w-full px-3 py-2 min-h-[40px] rounded-md bg-[#141A17] border border-[#314239] text-sm text-[#F4F1E8]"
                  />
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_MOTIFS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMaskMotif(m)}
                      className="px-2.5 py-1.5 rounded bg-[#233029] hover:bg-[#1E7F5C]/30 text-xs text-[#C7D1CB] cursor-pointer whitespace-nowrap"
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#314239]">
                  <button
                    type="button"
                    onClick={() =>
                      runAction('campus-life', {
                        type: 'CRAFT_SPIRIT_MASK',
                        characterId: selectedPc.id,
                        motif: maskMotif,
                      })
                    }
                    className="px-4 py-2 min-h-[40px] rounded-lg bg-[#1E7F5C] hover:bg-[#23936B] text-xs font-semibold text-[#F8FAF8] cursor-pointer whitespace-nowrap"
                  >
                    {pcRecord.spiritMask ? 'Recraft Spirit Mask' : 'Craft Spirit Mask'}
                  </button>

                  {pcRecord.spiritMask && (
                    <button
                      type="button"
                      onClick={() =>
                        runAction('campus-life', {
                          type: 'TOGGLE_MASK_ACTIVATION',
                          characterId: selectedPc.id,
                          dailyUsed: !pcRecord.spiritMask!.dailyUsed,
                        })
                      }
                      className="px-4 py-2 min-h-[40px] rounded-lg border border-[#D49226]/60 bg-[#D49226]/10 text-xs font-semibold text-[#F4C874] cursor-pointer whitespace-nowrap"
                    >
                      {pcRecord.spiritMask.dailyUsed ? 'Reset Daily Resonance' : 'Activate Daily Resonance'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F1E8]">
                <Calendar className="w-4 h-4 text-[#40B584]" />
                <span>Cohort Spirit Masks</span>
              </div>
              <div className="rounded-lg bg-[#1B241F] border border-[#314239] divide-y divide-[#314239]">
                {partyList.map((pc) => {
                  const rec = ensureCharacterAcademia(apState, pc.id);
                  return (
                    <div key={pc.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-sm font-medium text-[#F4F1E8]">{pc.name}</div>
                        <div className="text-xs text-[#A8B5AD]">
                          {rec.spiritMask
                            ? `${rec.spiritMask.motif} Mask · Tier ${rec.spiritMask.tier} · Crafted Month ${rec.spiritMask.craftedAtMonth}`
                            : 'No academy mask crafted yet'}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono ${
                          rec.spiritMask
                            ? rec.spiritMask.dailyUsed
                              ? 'text-[#D49226]'
                              : 'text-[#40B584]'
                            : 'text-[#77877D]'
                        }`}
                      >
                        {rec.spiritMask
                          ? rec.spiritMask.dailyUsed
                            ? 'Expended'
                            : 'Ready'
                          : 'Uncrafted'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'expedition' && (
          <div className="space-y-6">
            {/* Expedition Header Summary Strip */}
            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-mono text-[#D49226]">
                  Book 3 · Howl of the Endless Tempest (Levels 8–12)
                </div>
                <h3
                  className="text-lg font-semibold text-[#F4F1E8]"
                  style={{ fontFamily: SUNBOUGH_AP_MODULE.theme.typography.displayFont }}
                >
                  Faculty Expedition, Kituva &amp; Julara Rebellion Board
                </h3>
                <p className="text-xs text-[#A8B5AD] max-w-2xl leading-relaxed">
                  Track Lore-Speaker mentorship, Teacher Life arcs, Ixama’s five Cloud Dragon relics, your three-month Red-Silt &amp; Kituva downtime, Savanna Scale-Lords diplomacy, Julara’s four rebel factions, and the 12-hour Sacrifice Clock beneath the cliff-town.
                </p>
              </div>
              {!b3.facultyInducted ? (
                <button
                  type="button"
                  onClick={() =>
                    runAction('book3-expedition', {
                      type: 'INDUCT_BOOK3_FACULTY',
                      ubaSparedInBook2: Boolean(worldFlags.s6_uba_resolved_peacefully),
                    })
                  }
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-[#D49226] hover:bg-[#E0A136] text-xs font-semibold text-[#141A17] cursor-pointer whitespace-nowrap"
                >
                  Induct Lore-Speaker Faculty (+12 gp/mo)
                </button>
              ) : (
                <div className="text-xs font-mono tabular-nums text-[#40B584]">
                  Faculty Active · Stipend {apState.monthlyStipendGp} gp/mo
                  {b3.ubaInCohort ? ' · Uba in Cohort' : ''}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Teacher Life, Relics & 3-Month Downtime */}
              <div className="lg:col-span-6 space-y-5">
                {/* 5 Teacher Life Arcs & Onyija Appraisal */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Teacher Life Arcs &amp; Mentorship
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#D49226]">
                      {b3.completedTeacherArcs.length}/5 Arcs · Onyija Appraisal {b3.appraisalPoints}/4
                    </span>
                  </div>
                  <div className="divide-y divide-[#314239]/80">
                    {BOOK3_TEACHER_ARCS.map((arc) => {
                      const done = b3.completedTeacherArcs.includes(arc.id);
                      return (
                        <div key={arc.id} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-[#F4F1E8]">
                              {arc.title}{' '}
                              <span className="font-normal text-[#A8B5AD]">· {arc.focusStudents}</span>
                            </div>
                            <p className="text-[11px] text-[#A8B5AD] leading-relaxed">{arc.summary}</p>
                          </div>
                          <button
                            type="button"
                            disabled={done}
                            onClick={() =>
                              runAction('book3-expedition', {
                                type: 'RECORD_TEACHER_ARC',
                                arcId: arc.id,
                                appraisalPointsDelta: arc.id === 'sparring-and-study' ? 2 : 0,
                              })
                            }
                            className="px-2.5 py-1.5 min-h-[32px] rounded bg-[#233029] hover:bg-[#1E7F5C] disabled:opacity-45 text-[11px] font-medium text-[#F4F1E8] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {done ? 'Logged' : 'Complete'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Ixama 5-Relic Checklist */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Red-Silt Ruins · Ixama Cloud Dragon Relics
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#40B584]">
                      {b3.ixamaRelicsFound.length}/5 Relics · {b3.ixamaOutcome}
                    </span>
                  </div>
                  <div className="divide-y divide-[#314239]/80">
                    {IXAMA_RELIC_SPECS.map((relic) => {
                      const found = b3.ixamaRelicsFound.includes(relic.id);
                      return (
                        <div key={relic.id} className="py-2 flex items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="text-xs font-medium text-[#F4F1E8]">{relic.label}</div>
                            <div className="text-[11px] text-[#A8B5AD]">{relic.locationHint}</div>
                          </div>
                          <button
                            type="button"
                            disabled={found}
                            onClick={() =>
                              runAction('book3-expedition', {
                                type: 'COLLECT_IXAMA_RELIC',
                                relicId: relic.id,
                              })
                            }
                            className="px-2.5 py-1.5 min-h-[30px] rounded bg-[#233029] hover:bg-[#1E7F5C] disabled:opacity-45 text-[11px] font-medium text-[#F4F1E8] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {found ? 'Recovered' : 'Record'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {b3.ixamaOutcome === 'unresolved' && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#314239]">
                      <button
                        type="button"
                        onClick={() =>
                          runAction('book3-expedition', {
                            type: 'RESOLVE_IXAMA_PARLEY',
                            outcome: 'pacified',
                          })
                        }
                        className="px-3 py-1.5 min-h-[34px] rounded bg-[#1E7F5C] hover:bg-[#23936B] text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                      >
                        Pacify Ixama (Remind Pact)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction('book3-expedition', {
                            type: 'RESOLVE_IXAMA_PARLEY',
                            outcome: 'defeated',
                          })
                        }
                        className="px-3 py-1.5 min-h-[34px] rounded border border-[#D95B52]/60 bg-[#D95B52]/10 text-xs font-medium text-[#F6B4AE] cursor-pointer"
                      >
                        Record Combat Victory
                      </button>
                    </div>
                  )}
                </div>

                {/* 3-Month Downtime Allocator: Practical Research vs Rebuild Kituva */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      3-Month Field Downtime &amp; Kituva Restoration
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#D49226]">
                      {b3.downtimeMonthsCompleted}/3 Months · {b3.kituvaRestorationPoints} Restoration Pts
                    </span>
                  </div>
                  <div className="text-xs text-[#A8B5AD] leading-relaxed">
                    <strong className="text-[#F4F1E8]">{kituvaTier.label}:</strong> {kituvaTier.casualtySummary}
                  </div>
                  {b3.dragonDiscipleInsightUnlocked && (
                    <div className="text-xs text-[#40B584]">
                      Unlocked: Cloud Dragon Disciple archetype insight from Red-Silt Practical Research.
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={b3.downtimeMonthsCompleted >= 3 || !selectedPc}
                      onClick={() =>
                        selectedPc &&
                        runAction('book3-expedition', {
                          type: 'ALLOCATE_BOOK3_DOWNTIME_MONTH',
                          characterId: selectedPc.id,
                          characterName: selectedPc.name,
                          characterLevel: selectedPc.level,
                          activity: 'practical-research',
                          site: 'red-silt-ruins',
                          d20: rollD20(),
                          modifier: Math.max(activeSkillMod, selectedPc.level + 6),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-40 text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                    >
                      <Dice5 className="w-3.5 h-3.5" />
                      <span>Practical Research (DC 25)</span>
                    </button>
                    <button
                      type="button"
                      disabled={b3.downtimeMonthsCompleted >= 3 || !selectedPc}
                      onClick={() =>
                        selectedPc &&
                        runAction('book3-expedition', {
                          type: 'ALLOCATE_BOOK3_DOWNTIME_MONTH',
                          characterId: selectedPc.id,
                          characterName: selectedPc.name,
                          characterLevel: selectedPc.level,
                          activity: 'rebuild-kituva',
                          d20: rollD20(),
                          modifier: Math.max(activeSkillMod, selectedPc.level + 6),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded border border-[#D49226]/60 bg-[#D49226]/10 hover:bg-[#D49226]/20 disabled:opacity-40 text-xs font-semibold text-[#F4C874] cursor-pointer"
                    >
                      <Dice5 className="w-3.5 h-3.5" />
                      <span>Rebuild Kituva (DC 25)</span>
                    </button>
                    {b3.halbrixOutcome === 'reformed-pact' && selectedPc && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction('book3-expedition', {
                            type: 'ALLOCATE_BOOK3_DOWNTIME_MONTH',
                            characterId: selectedPc.id,
                            characterName: selectedPc.name,
                            characterLevel: selectedPc.level,
                            activity: 'practical-research',
                            site: 'vacant-eye-observatory',
                            d20: rollD20(),
                            modifier: Math.max(activeSkillMod, selectedPc.level + 8),
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded bg-[#233029] hover:bg-[#1E7F5C] text-xs font-medium text-[#F4F1E8] cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Vacant Eye Observatory (DC 27)</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Scale-Lords, Vacant Eye, Julara 4-Faction Rebellion & Sacrifice Clock */}
              <div className="lg:col-span-6 space-y-5">
                {/* Savanna Scale-Lords & Vacant Eye Status */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Savanna Scale-Lords &amp; Vacant Eye Ledger
                    </h4>
                    <span className="text-xs font-mono text-[#A8B5AD]">
                      Route: {b3.vacantEyeRoute}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Scale-Lords &amp; Vesk</div>
                      <div className="font-semibold text-[#F4F1E8] mt-0.5">
                        {b3.veskEndorsed
                          ? 'Vesk Endorsed · Warriors March'
                          : b3.scaleLordsAllied
                            ? 'Allied (Vesk Pending)'
                            : 'Not Yet Allied'}
                      </div>
                    </div>
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Gift Foretold Prophecy</div>
                      <div className="font-semibold text-[#D49226] mt-0.5 capitalize">
                        {b3.giftForetoldStatus}
                      </div>
                    </div>
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Vacant Eye Captives</div>
                      <div className="font-semibold text-[#40B584] mt-0.5">
                        Gully: {b3.gullyRescued ? 'Freed' : 'Held'} · Iboka:{' '}
                        {b3.ibokaRescued ? 'Freed' : b3.ibokaDecision === 'rejoined-expedition' ? 'Safe' : 'Held'}
                      </div>
                    </div>
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Halbrix Far-Sight</div>
                      <div className="font-semibold text-[#F4F1E8] mt-0.5">
                        {b3.halbrixOutcome === 'reformed-pact'
                          ? 'Reformed Scholar Pact'
                          : b3.halbrixOutcome === 'defeated'
                            ? 'Defeated'
                            : 'Unresolved'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Julara 4-Faction Rebellion Board */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Julara Cliff-Town Rebellion Board
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#D49226]">
                      {b3.jularaRecruitedFactions.length}/4 Factions · Alehouse Garrison: {jularaGarrisonCount}
                    </span>
                  </div>
                  <div className="divide-y divide-[#314239]/80">
                    {JULARA_FACTION_SPECS.map((faction) => {
                      const allied = b3.jularaRecruitedFactions.includes(faction.id);
                      return (
                        <div key={faction.id} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-[#F4F1E8]">
                              {faction.name}{' '}
                              <span className="font-normal text-[#A8B5AD]">· {faction.leader}</span>
                            </div>
                            <p className="text-[11px] text-[#A8B5AD] leading-relaxed">
                              {faction.missionSummary}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={allied}
                            onClick={() =>
                              runAction('book3-expedition', {
                                type: 'RECRUIT_JULARA_FACTION',
                                factionId: faction.id,
                              })
                            }
                            className="px-2.5 py-1.5 min-h-[32px] rounded bg-[#233029] hover:bg-[#1E7F5C] disabled:opacity-45 text-[11px] font-medium text-[#F4F1E8] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {allied ? 'Allied' : 'Recruit'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="pt-2 border-t border-[#314239] flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#A8B5AD]">
                      <strong className="text-[#F4F1E8]">Father Heverin Dagamba:</strong>{' '}
                      {b3.heverinRedeemed
                        ? 'Redeemed at dawn — speaking Oathbow awakened!'
                        : 'Needs 3+ rebel factions for his dawn Oathbow redemption.'}
                    </div>
                    <button
                      type="button"
                      disabled={b3.heverinRedeemed || b3.jularaRecruitedFactions.length < 3}
                      onClick={() =>
                        runAction('book3-expedition', { type: 'REDEEM_FATHER_HEVERIN' })
                      }
                      className="px-3 py-1.5 min-h-[34px] rounded bg-[#D49226] hover:bg-[#E0A136] disabled:opacity-40 text-xs font-semibold text-[#141A17] cursor-pointer whitespace-nowrap"
                    >
                      {b3.heverinRedeemed ? 'Oathbow Awakened' : 'Dawn Pep Talk'}
                    </button>
                  </div>
                </div>

                {/* Live 12-Hour Sacrifice Clock */}
                <div className="rounded-lg bg-[#1B241F] border border-[#D95B52]/50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#D95B52]" />
                      <h4 className="text-sm font-semibold text-[#F4F1E8]">
                        Smuggler Caves 12-Hour Sacrifice Clock
                      </h4>
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums font-semibold ${
                        b3.sacrificeClockStopped ? 'text-[#40B584]' : 'text-[#D95B52]'
                      }`}
                    >
                      {b3.sacrificeClockStopped
                        ? `HALTED at ${b3.sacrificeClockHours}h`
                        : `${b3.sacrificeClockHours}h / 72h`}
                    </span>
                  </div>
                  <p className="text-xs text-[#F4F1E8] leading-relaxed">{sacrificeTier.summary}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] tabular-nums">
                    {SACRIFICE_CLOCK_CAPTIVES.map((cap) => {
                      const lost = b3.sacrificeClockHours >= cap.hourThreshold;
                      return (
                        <div
                          key={cap.order}
                          className={`px-2.5 py-1.5 rounded border ${
                            lost
                              ? 'bg-[#D95B52]/15 border-[#D95B52]/50 text-[#F6B4AE] line-through'
                              : 'bg-[#141A17] border-[#314239] text-[#C7D1CB]'
                          }`}
                        >
                          {cap.hourThreshold}h · {cap.name} ({cap.role})
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={b3.sacrificeClockStopped || b3.sacrificeClockHours >= 72}
                      onClick={() =>
                        runAction('book3-expedition', {
                          type: 'ADVANCE_SACRIFICE_CLOCK',
                          hoursDelta: 12,
                          reason: 'Party delayed / rested beneath Julara',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded border border-[#D95B52]/60 bg-[#D95B52]/15 hover:bg-[#D95B52]/25 disabled:opacity-40 text-xs font-medium text-[#F6B4AE] cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Advance +12 Hours</span>
                    </button>
                    <button
                      type="button"
                      disabled={b3.sacrificeClockStopped}
                      onClick={() =>
                        runAction('book3-expedition', {
                          type: 'STOP_SACRIFICE_CLOCK',
                          korideLettersFound: true,
                        })
                      }
                      className="px-3 py-1.5 min-h-[34px] rounded bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-40 text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                    >
                      {b3.sacrificeClockStopped ? 'Clock Halted' : 'Halt Ritual & Secure Letters'}
                    </button>
                  </div>
                  {b3.korideLettersFound && (
                    <div className="text-xs text-[#D49226]">
                      Evidence Secured: Instructor Koride’s secret undated Caustic Egg correspondence recovered from Planning Cave E6.
                    </div>
                  )}
                </div>

                {/* Regional Expedition Overview Map Card */}
                <div className="rounded-lg overflow-hidden border border-[#314239] bg-[#1B241F]">
                  <div className="px-3.5 py-2 border-b border-[#314239] flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#F4F1E8]">
                      {SUNBOUGH_BOOK3_MAPS.drownedReachesOverview.label}
                    </span>
                    <span className="font-mono text-[#A8B5AD]">Drowned Reaches</span>
                  </div>
                  <div className="px-3.5 py-2.5 text-xs text-[#A8B5AD] leading-relaxed">
                    {SUNBOUGH_BOOK3_MAPS.drownedReachesOverview.summary}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'sun-temple' && (
          <div className="space-y-6">
            {/* Book 4 Embassy & Siege Header Strip */}
            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-mono text-[#D49226]">
                  Book 4 · Secrets of the Sun-Temple (Levels 12–15)
                </div>
                <h3
                  className="text-lg font-semibold text-[#F4F1E8]"
                  style={{ fontFamily: SUNBOUGH_AP_MODULE.theme.typography.displayFont }}
                >
                  Mzala Embassy, Eclipse Shrine &amp; Osibura Siege Board
                </h3>
                <p className="text-xs text-[#A8B5AD] max-w-2xl leading-relaxed">
                  Manage your six Sunbough delegation partners, seven-dignitary Influence Board, Speaker Kiruka’s 8-point Gate, Mzala’s 3-Strike City Laws, Workana’s Combat Ruse, Temba Safu’s Assassination Favor, Sun &amp; Moon Lanterns, Osibura Treasure Points, and the five-wave Golden City Siege.
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs font-mono tabular-nums text-[#C7D1CB]">
                  <span>
                    Kiruka Gate: <strong className="text-[#D49226]">{b4.dignitaryInfluence.kiruka}/8</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Total Influence: <strong className="text-[#40B584]">{b4TotalInfluence}/64</strong> (Tier {b4PolicyTier.tier})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Law Strikes: <strong className={b4.cityLawStrikes >= 2 ? 'text-[#F6B4AE]' : 'text-[#F4F1E8]'}>{b4.cityLawStrikes}/3</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Siege Waves: <strong className="text-[#D49226]">{b4.siegeWavesCleared}/5</strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!b4.embassyCommissioned ? (
                  <button
                    type="button"
                    onClick={() =>
                      runAction('book4-temple-city', {
                        type: 'COMMISSION_MZALA_EMBASSY',
                        korideLettersConfronted: Boolean(
                          b3.korideLettersFound || worldFlags.s11_koride_letters_found,
                        ),
                      })
                    }
                    className="px-4 py-2 min-h-[40px] rounded-lg bg-[#D49226] hover:bg-[#E0A136] text-xs font-semibold text-[#141A17] cursor-pointer whitespace-nowrap"
                  >
                    Commission Mzala Embassy
                  </button>
                ) : !b4.wakenaAudienceHeld ? (
                  <button
                    type="button"
                    disabled={b4.dignitaryInfluence.kiruka < 8}
                    onClick={() =>
                      runAction('book4-temple-city', { type: 'HOLD_WAKENA_AUDIENCE' })
                    }
                    className="px-4 py-2 min-h-[40px] rounded-lg bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-40 text-xs font-semibold text-[#F8FAF8] cursor-pointer whitespace-nowrap"
                  >
                    {b4.dignitaryInfluence.kiruka >= 8
                      ? 'Hold Wakena Audience'
                      : `Audience Locked (Kiruka ${b4.dignitaryInfluence.kiruka}/8)`}
                  </button>
                ) : (
                  <div className="text-xs font-mono tabular-nums text-[#40B584]">
                    Audience Held · {b4PolicyTier.label}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: 6-Teacher Delegates, 7-Dignitary Influence Board, Kiruka Gate & City Laws */}
              <div className="lg:col-span-6 space-y-5">
                {/* 6-Teacher Sunbough Delegation Selector */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Sunbough Delegation Partner (Active Bias)
                    </h4>
                    <span className="text-xs font-mono text-[#D49226]">
                      6 Faculty Specialists
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {BOOK4_DELEGATES.map((delegate) => {
                      const active = b4.activeDelegateId === delegate.id;
                      return (
                        <button
                          key={delegate.id}
                          type="button"
                          onClick={() =>
                            runAction('book4-temple-city', {
                              type: 'SELECT_DELEGATE',
                              delegateId: delegate.id,
                            })
                          }
                          className={`text-left rounded-md border p-3 transition-colors cursor-pointer space-y-1 ${
                            active
                              ? 'bg-[#233029] border-[#40B584]'
                              : 'bg-[#141A17] border-[#314239] hover:border-[#40B584]/50'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-[#F4F1E8]">
                              {delegate.name}
                            </span>
                            <span className="text-[11px] font-mono text-[#40B584]">
                              {active ? 'Active' : delegate.house.split(' ')[0]}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#A8B5AD] leading-relaxed">
                            {delegate.biasSummary}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 7-Dignitary Mzala Influence Board & Speaker Kiruka Gate */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Mzala Influence Board &amp; Speaker Kiruka Gate
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#40B584]">
                      {b4.wonOverDignitaries.length}/7 Won Over · {b4PolicyTier.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A8B5AD] leading-relaxed">
                    {b4PolicyTier.summary}
                    {b4.dignitaryInfluence.mbele < 2
                      ? ' Guildmaster Mbele hostility applies -2 to official court checks until Mbele reaches Influence 2.'
                      : ''}
                    {b4.dignitaryInfluence.kiruka >= 7
                      ? ' Palace servants grant +2 circumstance bonus on all court Influence checks.'
                      : ''}
                  </p>

                  <label className="inline-flex items-center gap-2 text-[11px] text-[#C7D1CB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mentionRebelsToTemba}
                      onChange={(e) => setMentionRebelsToTemba(e.target.checked)}
                      className="rounded border-[#314239] bg-[#141A17]"
                    />
                    <span>Mention Radiant Pride to Inquisitor-Chief Temba Safu (-2 rage penalty)</span>
                  </label>

                  <div className="divide-y divide-[#314239]/80">
                    {BOOK4_DIGNITARIES.map((dig) => {
                      const score = b4.dignitaryInfluence[dig.id];
                      const wonOver =
                        dig.id === 'kiruka'
                          ? score >= 8
                          : b4.wonOverDignitaries.includes(dig.id);
                      const lockedByKiruka =
                        dig.id === 'four-pillars' && b4.dignitaryInfluence.kiruka < 3;
                      const bestSkill = dig.keySkills[0] ?? 'diplomacy';
                      const bestMod = Math.max(
                        ...dig.keySkills.map((sk) => skillModifierFor(selectedPc, sk)),
                        (selectedPc?.level ?? 12) + 8,
                      );
                      return (
                        <div key={dig.id} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="text-xs font-semibold text-[#F4F1E8]">
                                {dig.name}
                              </span>
                              <span className="text-[11px] font-mono tabular-nums text-[#D49226]">
                                {score}/{dig.maxInfluence} · DC {dig.dc}
                                {wonOver ? ' · Won Over' : ''}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#A8B5AD] leading-relaxed">
                              {dig.unlockSummary}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={lockedByKiruka || !selectedPc}
                            onClick={() =>
                              selectedPc &&
                              runAction('book4-temple-city', {
                                type: 'INFLUENCE_DIGNITARY',
                                dignitaryId: dig.id,
                                characterName: selectedPc.name,
                                skill: bestSkill,
                                d20: rollD20(),
                                rerollD20:
                                  b4.activeDelegateId === 'tunde' && dig.id === 'zubar'
                                    ? rollD20()
                                    : undefined,
                                modifier: bestMod,
                                mentionedRebels:
                                  dig.id === 'temba-safu' ? mentionRebelsToTemba : undefined,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded bg-[#233029] hover:bg-[#1E7F5C] disabled:opacity-40 text-[11px] font-medium text-[#F4F1E8] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Dice5 className="w-3 h-3" />
                            <span>{lockedByKiruka ? 'Kiruka 3+' : `Lobby +${bestMod}`}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Speaker Kiruka Milestone Ladder */}
                  <div className="pt-2 border-t border-[#314239] space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#A8B5AD]">
                      Speaker Kiruka Gate Unlocks ({b4.dignitaryInfluence.kiruka}/8)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] tabular-nums">
                      {KIRUKA_MILESTONES.map((ms) => {
                        const unlocked = b4.dignitaryInfluence.kiruka >= ms.points;
                        return (
                          <div
                            key={ms.points}
                            className={`px-2.5 py-1.5 rounded border ${
                              unlocked
                                ? 'bg-[#1E7F5C]/15 border-[#40B584]/50 text-[#AEE8CD]'
                                : 'bg-[#141A17] border-[#314239] text-[#77877D]'
                            }`}
                          >
                            {ms.points} Inf · {ms.label}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 3-Strike City Law & Western Necropolis Research */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Mzala City Laws &amp; Western Necropolis Research
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#D49226]">
                      {b4.cityLawStrikes}/3 Strikes · {b4.necropolisResearchCount} Months
                    </span>
                  </div>
                  <div className="text-xs text-[#C7D1CB]">{b4LawStatus}</div>
                  {b4.necropolisBarred && (
                    <div className="text-xs text-[#F6B4AE]">
                      Delegation Barred: A critical tomb mishap revoked Western Necropolis research permits.
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={b4.cityLawStrikes >= 3}
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'RECORD_CITY_LAW_STRIKE',
                          reason: 'Curfew or Temple-District infraction',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded border border-[#D95B52]/60 bg-[#D95B52]/15 hover:bg-[#D95B52]/25 disabled:opacity-40 text-xs font-medium text-[#F6B4AE] cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Record Law Strike</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        b4.necropolisBarred ||
                        b4.dignitaryInfluence.kiruka < 5 ||
                        !selectedPc
                      }
                      onClick={() =>
                        selectedPc &&
                        runAction('book4-temple-city', {
                          type: 'PERFORM_NECROPOLIS_RESEARCH',
                          characterId: selectedPc.id,
                          characterName: selectedPc.name,
                          characterLevel: selectedPc.level,
                          d20: rollD20(),
                          modifier: Math.max(activeSkillMod, selectedPc.level + 8),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-40 text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Necropolis Research (DC 30)</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Combat Ruse, Assassination Favor, Eclipse Shrine, Osibura Research & Siege Readiness */}
              <div className="lg:col-span-6 space-y-5">
                {/* Workana Combat Ruse & Temba Safu Assassination Favor */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Workana Combat Ruse &amp; Temba Safu Favor
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#D49226]">
                      {b4.combatRusePoints} Ruse Pts · Wager {b4RuseTier.wagerGp.toLocaleString()} gp
                    </span>
                  </div>
                  <p className="text-xs text-[#C7D1CB] leading-relaxed">{b4RuseTier.label}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'RECORD_COMBAT_RUSE',
                          pointsDelta: 2,
                          note: 'Telegraphed false sparring stance',
                        })
                      }
                      className="px-3 py-1.5 min-h-[34px] rounded bg-[#233029] hover:bg-[#1E7F5C] text-xs font-medium text-[#F4F1E8] cursor-pointer"
                    >
                      +2 Ruse Points
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'RECORD_COMBAT_RUSE',
                          pointsDelta: 4,
                          note: 'Exhibition bout feint mastery',
                        })
                      }
                      className="px-3 py-1.5 min-h-[34px] rounded bg-[#1E7F5C] hover:bg-[#23936B] text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                    >
                      +4 Ruse Points
                    </button>
                  </div>
                  <div className="pt-2.5 border-t border-[#314239] flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#A8B5AD]">
                      <strong className="text-[#F4F1E8]">Temba Safu Assassination Favor:</strong>{' '}
                      {b4.assassinationFavorStatus === 'ready'
                        ? 'Ready — one lethal elimination before Siege Wave 4.'
                        : b4.assassinationFavorStatus === 'spent'
                          ? 'Spent — Workana eliminated before Wave 4.'
                          : 'Locked (reach Temba Safu Influence 8).'}
                    </div>
                    <button
                      type="button"
                      disabled={b4.assassinationFavorStatus !== 'ready'}
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'UPDATE_OSIBURA_AND_SIEGE',
                          spendAssassinationFavor: true,
                        })
                      }
                      className="px-3 py-1.5 min-h-[34px] rounded bg-[#D49226] hover:bg-[#E0A136] disabled:opacity-40 text-xs font-semibold text-[#141A17] cursor-pointer whitespace-nowrap"
                    >
                      {b4.assassinationFavorStatus === 'spent'
                        ? 'Favor Spent'
                        : 'Spend Assassination Favor'}
                    </button>
                  </div>
                </div>

                {/* Shrine of the Eclipse Ledger */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Shrine of the Eclipse &amp; Dajerma Apotheosis
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#40B584]">
                      Tablets {b4.tabletsRecovered}/4 · Dajerma: {b4.dajermaApotheosis}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Sun &amp; Moon Lanterns</div>
                      <div className="font-semibold text-[#F4F1E8] mt-0.5">
                        Twilight: {b4.twilightLanternFound ? 'Lit' : 'Missing'} · Midday:{' '}
                        {b4.middayLanternFound ? 'Lit' : 'Missing'}
                      </div>
                    </div>
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Shrine Factions</div>
                      <div className="font-semibold text-[#F4F1E8] mt-0.5 capitalize">
                        Sewel: {b4.sewelAllied ? 'Allied' : 'Pending'} · Gambula: {b4.gambulaOutcome}
                      </div>
                    </div>
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Sir Umanda</div>
                      <div className="font-semibold text-[#40B584] mt-0.5 capitalize">
                        {b4.umandaOutcome}
                      </div>
                    </div>
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Golden Plate Map</div>
                      <div className="font-semibold text-[#D49226] mt-0.5">
                        {b4.goldenPlateMapFound ? 'Osibura Charted' : 'Sealed in Vault A23'}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={b4.twilightLanternFound}
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'UPDATE_ECLIPSE_SHRINE',
                          twilightLanternFound: true,
                        })
                      }
                      className="px-2.5 py-1.5 min-h-[32px] rounded bg-[#233029] hover:bg-[#1E7F5C] disabled:opacity-40 text-[11px] font-medium text-[#F4F1E8] cursor-pointer"
                    >
                      {b4.twilightLanternFound ? 'Twilight Lantern Lit' : 'Find Twilight Lantern'}
                    </button>
                    <button
                      type="button"
                      disabled={b4.middayLanternFound}
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'UPDATE_ECLIPSE_SHRINE',
                          middayLanternFound: true,
                        })
                      }
                      className="px-2.5 py-1.5 min-h-[32px] rounded bg-[#233029] hover:bg-[#1E7F5C] disabled:opacity-40 text-[11px] font-medium text-[#F4F1E8] cursor-pointer"
                    >
                      {b4.middayLanternFound ? 'Midday Lantern Lit' : 'Find Midday Lantern'}
                    </button>
                    <button
                      type="button"
                      disabled={b4.dajermaApotheosis === 'ascended'}
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'UPDATE_ECLIPSE_SHRINE',
                          dajermaApotheosis: 'ascended',
                        })
                      }
                      className="px-2.5 py-1.5 min-h-[32px] rounded bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-40 text-[11px] font-semibold text-[#F8FAF8] cursor-pointer"
                    >
                      {b4.dajermaApotheosis === 'ascended'
                        ? 'Dajerma Ascended'
                        : 'Restore Dajerma (+120 XP)'}
                    </button>
                    <button
                      type="button"
                      disabled={b4.tabletsRecovered >= 4 && b4.goldenPlateMapFound}
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'UPDATE_ECLIPSE_SHRINE',
                          tabletsRecovered: Math.min(4, b4.tabletsRecovered + 1),
                          goldenPlateMapFound: b4.tabletsRecovered + 1 >= 4 ? true : b4.goldenPlateMapFound,
                        })
                      }
                      className="px-2.5 py-1.5 min-h-[32px] rounded border border-[#D49226]/60 bg-[#D49226]/10 hover:bg-[#D49226]/20 disabled:opacity-40 text-[11px] font-medium text-[#F4C874] cursor-pointer"
                    >
                      Recover Tablet ({b4.tabletsRecovered}/4)
                    </button>
                  </div>
                </div>

                {/* Osibura Practical Research & Bazaar of Favors Treasure Points */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Osibura Practical Research &amp; Bazaar of Favors
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#D49226]">
                      {b4.treasurePoints}/4 Treasure Points · {b4.osiburaResearchCount} Months
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-[11px] text-[#C7D1CB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={osiburaSecretGamble}
                      onChange={(e) => setOsiburaSecretGamble(e.target.checked)}
                      className="rounded border-[#314239] bg-[#141A17]"
                    />
                    <span>Secret Research Gamble (+2 Treasure Points on Critical Success)</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!selectedPc}
                      onClick={() =>
                        selectedPc &&
                        runAction('book4-temple-city', {
                          type: 'PERFORM_OSIBURA_RESEARCH',
                          characterId: selectedPc.id,
                          characterName: selectedPc.name,
                          characterLevel: selectedPc.level,
                          d20: rollD20(),
                          modifier: Math.max(activeSkillMod, selectedPc.level + 9),
                          takeSecretGamble: osiburaSecretGamble,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-40 text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                    >
                      <Dice5 className="w-3.5 h-3.5" />
                      <span>Osibura Research (DC 32)</span>
                    </button>
                    <button
                      type="button"
                      disabled={b4.treasurePoints < 1}
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'REDEEM_TREASURE_POINTS',
                          cost: 1,
                          rewardName: 'Bazaar Stipend & Level 14 Consumable (1,000 gp)',
                        })
                      }
                      className="px-3 py-1.5 min-h-[34px] rounded bg-[#233029] hover:bg-[#1E7F5C] disabled:opacity-40 text-xs font-medium text-[#F4F1E8] cursor-pointer"
                    >
                      Redeem 1 TP (+1,000 gp)
                    </button>
                    <button
                      type="button"
                      disabled={b4.treasurePoints < 3}
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'REDEEM_TREASURE_POINTS',
                          cost: 3,
                          rewardName: 'Osibura Level 14 Permanent Magic Item',
                        })
                      }
                      className="px-3 py-1.5 min-h-[34px] rounded border border-[#D49226]/60 bg-[#D49226]/10 hover:bg-[#D49226]/20 disabled:opacity-40 text-xs font-semibold text-[#F4C874] cursor-pointer"
                    >
                      Redeem 3 TP (L14 Item)
                    </button>
                  </div>
                  {b4.redeemedOsiburaRewards.length > 0 && (
                    <div className="text-[11px] text-[#A8B5AD] pt-1 border-t border-[#314239]">
                      Claimed: {b4.redeemedOsiburaRewards.join(' · ')}
                    </div>
                  )}
                </div>

                {/* Golden City Siege Readiness & Overview Strip */}
                <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F4F1E8]">
                      Golden City Siege Readiness (Session 15)
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-[#D49226]">
                      Waves Cleared: {b4.siegeWavesCleared}/5
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Jungle Wrestling</div>
                      <div className="font-semibold text-[#F4F1E8] mt-0.5">
                        {b4.canopyWrestlingWon ? 'Won (+1 TP & Safe Pass)' : 'Pending'}
                      </div>
                    </div>
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Stampede &amp; Nemesis Well</div>
                      <div className="font-semibold text-[#F4F1E8] mt-0.5">
                        Stampede: {b4.stampedeRescued ? 'Saved' : 'Open'} · Vision:{' '}
                        {b4.nemesisWellVisionSeen ? 'Seen' : 'Unseen'}
                      </div>
                    </div>
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Dajerma Eclipse Aid</div>
                      <div className="font-semibold text-[#40B584] mt-0.5">
                        {b4.eclipseAidTriggered
                          ? 'Total Eclipse Active'
                          : b4.dajermaApotheosis === 'ascended'
                            ? 'Ready for Wave 5'
                            : 'Requires Ascended Goddess'}
                      </div>
                    </div>
                    <div className="rounded bg-[#141A17] border border-[#314239]/80 p-2.5">
                      <div className="text-[11px] text-[#A8B5AD]">Elder Dimari &amp; Book 5 Hook</div>
                      <div className="font-semibold text-[#D49226] mt-0.5">
                        {b4.dimariBroughtToSunbough
                          ? 'Crimson Gate Revealed'
                          : 'Awaiting Ritual Completion'}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={b4.siegeWavesCleared >= 5}
                      onClick={() =>
                        runAction('book4-temple-city', {
                          type: 'UPDATE_OSIBURA_AND_SIEGE',
                          siegeWavesCleared: Math.min(5, b4.siegeWavesCleared + 1),
                          eclipseAidTriggered:
                            b4.siegeWavesCleared + 1 >= 5 && b4.dajermaApotheosis === 'ascended'
                              ? true
                              : b4.eclipseAidTriggered,
                          dimariBroughtToSunbough:
                            b4.siegeWavesCleared + 1 >= 5 ? true : b4.dimariBroughtToSunbough,
                        })
                      }
                      className="px-3 py-1.5 min-h-[34px] rounded bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-40 text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                    >
                      {b4.siegeWavesCleared >= 5
                        ? 'All 5 Siege Waves Cleared'
                        : `Advance Siege Wave (${b4.siegeWavesCleared + 1}/5)`}
                    </button>
                    {!b4.stampedeRescued && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction('book4-temple-city', {
                            type: 'UPDATE_OSIBURA_AND_SIEGE',
                            stampedeRescued: true,
                          })
                        }
                        className="px-3 py-1.5 min-h-[34px] rounded bg-[#233029] hover:bg-[#1E7F5C] text-xs font-medium text-[#F4F1E8] cursor-pointer"
                      >
                        Record Stampede Rescue (+1 TP)
                      </button>
                    )}
                  </div>
                </div>

                {/* Book 4 Twin City Map Summary Card */}
                <div className="rounded-lg overflow-hidden border border-[#314239] bg-[#1B241F] divide-y divide-[#314239]/80">
                  <div className="px-3.5 py-2.5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#F4F1E8]">
                        {SUNBOUGH_BOOK4_MAPS.mzalaOverview.label}
                      </span>
                      <span className="font-mono text-[#A8B5AD]">Sun-Temple City</span>
                    </div>
                    <p className="text-[11px] text-[#A8B5AD] leading-relaxed">
                      {SUNBOUGH_BOOK4_MAPS.mzalaOverview.summary}
                    </p>
                  </div>
                  <div className="px-3.5 py-2.5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#F4F1E8]">
                        {SUNBOUGH_BOOK4_MAPS.osiburaOverview.label}
                      </span>
                      <span className="font-mono text-[#A8B5AD]">Hidden Golden City</span>
                    </div>
                    <p className="text-[11px] text-[#A8B5AD] leading-relaxed">
                      {SUNBOUGH_BOOK4_MAPS.osiburaOverview.summary}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'red-horizon' && (
          <SunboughBook5HorizonPanel
            b5={b5}
            displayFont={SUNBOUGH_AP_MODULE.theme.typography.displayFont}
            selectedPc={selectedPc}
            party={activeParty}
            onDispatch={(action) => runAction('book5-red-horizon', action)}
          />
        )}

        {tab === 'ancients' && (
          <SunboughBook6AncientsPanel
            worldFlags={campaign.worldFlags}
            b6={b6}
            displayFont={SUNBOUGH_AP_MODULE.theme.typography.displayFont}
            selectedPc={selectedPc}
            onDispatch={(action) => runAction('book6-ancients', action)}
          />
        )}
      </div>
    </section>
  );
};
