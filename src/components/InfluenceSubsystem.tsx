import {canParticipate,bestChallengeActor,challengeModifier,resolveChallengeCheck} from '../lib/campaigns/challengeChecks';
import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  EyeOff,
  HelpCircle,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Users,
} from 'lucide-react';
import { CharacterSheet, DegreeOfSuccess, InfluenceScene, SkillKey } from '../types/pf2e';
import {
  degreeColorClass,
  degreeLabel,
  evaluateDegreeOfSuccess,
  formatMod,
  rollD20,
  rollSecretCheck,
  formatSecretRollText,
} from '../lib/pf2eRules';
import { DM_DIM_TEXT_CLASS, DmTag, useDmMode } from '../lib/dmMode';
import { playSfx } from '../lib/sfx';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect, useInspect } from './InspectOverlay';

interface InfluenceSubsystemProps {
  scene: InfluenceScene;
  party: CharacterSheet[];
  storageKey?: string;
  onComplete: (result: {
    flagsEarned: string[];
    noticedSeeds: string[];
    summary: string;
    npcPoints: Record<string, number>;
    heroPointsByPc: Record<string, number>;
  }) => void;
}

interface InfluenceLog {
  id: string;
  round: number;
  actor: string;
  target: string;
  text: string;
  isSecret?: boolean;
  /** Raw secret roll + DC (DM Mode only) */
  gmDetail?: string;
  degree?: DegreeOfSuccess;
  delta?: number;
}

interface PendingInfluenceReroll {
  pcId: string;
  npcId: string;
  skill: SkillKey;
  dc: number;
  prevPointsBeforeRoll: number;
}

interface SavedInfluenceState {
  round: number;
  actedThisRound: string[];
  selectedNpcId: string;
  pointsByNpc: Record<string, number>;
  discoveredNotes: Record<string, string[]>;
  heroPointsByPc: Record<string, number>;
  logs: InfluenceLog[];
  finished: boolean;
  pendingReroll?: PendingInfluenceReroll | null;
}

function loadSavedInfluence(storageKey?: string): SavedInfluenceState | null {
  if (!storageKey) return null;
  try {
    const raw = campaignStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedInfluenceState;
    if (parsed && typeof parsed.round === 'number' && parsed.pointsByNpc) {
      return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return null;
}


/** Skill words used to match an NPC's influence weaknesses and resistances to a check. */
const SKILL_WORDS: Record<string, string[]> = {
  acrobatics: ['acrobatics'], arcana: ['arcana', 'arcane'], athletics: ['athletics'], crafting: ['crafting'],
  deception: ['deception', 'bluff', 'lie', 'lying'], diplomacy: ['diplomacy', 'polite', 'courtesy'],
  intimidation: ['intimidation', 'threat', 'intimidate'], medicine: ['medicine'], nature: ['nature', 'primal'],
  occultism: ['occultism', 'occult'], performance: ['performance'], religion: ['religion', 'divine'],
  society: ['society', 'history', 'etiquette'], stealth: ['stealth'], survival: ['survival'], thievery: ['thievery'],
};

/**
 * Influence (GM Core): a check that plays to an NPC's weakness gets an easier DC, one that hits a
 * resistance a harder DC. The app uses -2 / +2 when the weakness or resistance names the skill.
 */
export function influenceDcFor(npc: { weaknesses: string[]; resistances: string[] }, skill: string, baseDc: number): { dc: number; note?: string } {
  const words = SKILL_WORDS[skill] ?? [skill];
  const hits = (list: string[]) => list.find((w) => words.some((x) => w.toLowerCase().includes(x)));
  const weak = hits(npc.weaknesses);
  const resist = hits(npc.resistances);
  if (weak && !resist) return { dc: baseDc - 2, note: `weakness: ${weak}` };
  if (resist && !weak) return { dc: baseDc + 2, note: `resistance: ${resist}` };
  return { dc: baseDc };
}

export const InfluenceSubsystem: React.FC<InfluenceSubsystemProps> = ({
  scene,
  party,
  storageKey,
  onComplete,
}) => {
  const saved = loadSavedInfluence(storageKey);

  const { dmMode } = useDmMode();
  const [round, setRound] = useState<number>(() => saved?.round ?? 1);
  const [actedThisRound, setActedThisRound] = useState<string[]>(() => saved?.actedThisRound ?? []);
  const [selectedPcId, setSelectedPcId] = useState<string>('auto');
  const [selectedNpcId, setSelectedNpcId] = useState<string>(() =>
    saved?.selectedNpcId && scene.npcs.some((n) => n.id === saved.selectedNpcId)
      ? saved.selectedNpcId
      : scene.npcs[0]?.id ?? ''
  );
  const [pointsByNpc, setPointsByNpc] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(scene.npcs.map((n) => [n.id, 0]));
    return saved?.pointsByNpc ? { ...defaults, ...saved.pointsByNpc } : defaults;
  });
  const [discoveredNotes, setDiscoveredNotes] = useState<Record<string, string[]>>(
    () => saved?.discoveredNotes ?? {}
  );
  const [heroPointsByPc, setHeroPointsByPc] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.map((p) => [p.id, Math.max(0, Math.min(3, p.heroPoints ?? 0))]));
    return saved?.heroPointsByPc ? { ...defaults, ...saved.heroPointsByPc } : defaults;
  });
  const [pendingReroll, setPendingReroll] = useState<PendingInfluenceReroll | null>(()=>saved?.pendingReroll??null);
  const [logs, setLogs] = useState<InfluenceLog[]>(() => saved?.logs ?? []);
  const [finished, setFinished] = useState<boolean>(() => saved?.finished ?? false);
  const [showLogHistory, setShowLogHistory] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const { longPressProps } = useInspect();

  useEffect(() => {
    if (!storageKey) return;
    try {
      const payload: SavedInfluenceState = {
        round,
        actedThisRound,
        selectedNpcId,
        pointsByNpc,
        discoveredNotes,
        heroPointsByPc,
        logs,
        finished,
        pendingReroll,
      };
      campaignStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [storageKey, round, actedThisRound, selectedNpcId, pointsByNpc, discoveredNotes, heroPointsByPc, logs, finished, pendingReroll]);

  const isAutoBest = selectedPcId === 'auto';
  const unactedParty = party.filter((p) => canParticipate(p)&&!actedThisRound.includes(p.id));
  const selectedPc = isAutoBest
    ? unactedParty[0] ?? party[0]
    : party.find((p) => p.id === selectedPcId) ?? unactedParty[0] ?? party[0];
  const selectedNpc = scene.npcs.find((n) => n.id === selectedNpcId) ?? scene.npcs[0];
  const canAct = isAutoBest ? unactedParty.length > 0 : Boolean(selectedPc && canParticipate(selectedPc) && !actedThisRound.includes(selectedPc.id));
  const latestLog = logs[0] ?? null;

  const totalMilestones = scene.npcs.reduce((sum, n) => sum + n.thresholds.length, 0);
  const unlockedMilestones = scene.npcs.reduce(
    (sum, n) => sum + n.thresholds.filter((t) => (pointsByNpc[n.id] ?? 0) >= t.points).length,
    0
  );

  const resolveActorForSkill = (skill: SkillKey): CharacterSheet | undefined => {
    if (isAutoBest) return bestChallengeActor(unactedParty, skill);
    if (selectedPc && canParticipate(selectedPc) && !actedThisRound.includes(selectedPc.id)) return selectedPc;
    return undefined;
  };

  const advanceTurnTracking = (actorId: string) => {
    const nextActed = actedThisRound.includes(actorId) ? actedThisRound : [...actedThisRound, actorId];
    if (party.filter(canParticipate).every(p=>nextActed.includes(p.id))) {
      if (round >= scene.totalRounds) {
        setActedThisRound(nextActed);
        setFinished(true);
      } else {
        setRound((r) => r + 1);
        setActedThisRound([]);
        setSelectedPcId('auto');
      }
    } else {
      setActedThisRound(nextActed);
      if (!isAutoBest) {
        setSelectedPcId('auto');
      }
    }
  };

  /**
   * Behind-the-DM-Screen Secret Discovery Check!
   * Never reveals raw d20, modifier, or DC — and delivers plausible misinformation on Critical Failure!
   */
  const handleSecretDiscovery = (
    actor: CharacterSheet,
    disc: {
      skill: SkillKey;
      dc: number;
      reveals: string;
      falseReveal?: string;
    }
  ) => {
    if (!actor || !canParticipate(actor) || !actor.skills?.[disc.skill] || !selectedNpc || actedThisRound.includes(actor.id) || finished || pendingReroll) return;
    const mod = challengeModifier(actor,disc.skill);
    const secretRoll = rollSecretCheck(mod, disc.dc);
    const { degree } = secretRoll;
    playSfx('click');

    let noteText = '';
    if (degree === 'criticalSuccess' || degree === 'success') {
      noteText = disc.reveals;
      setDiscoveredNotes((prev) => ({
        ...prev,
        [selectedNpc.id]: Array.from(new Set([...(prev[selectedNpc.id] ?? []), noteText])),
      }));
    } else if (degree === 'criticalFailure') {
      noteText =
        disc.falseReveal ||
        `You suspect ${selectedNpc.name} responds best to blunt Intimidation.`;
      setDiscoveredNotes((prev) => ({
        ...prev,
        [selectedNpc.id]: Array.from(new Set([...(prev[selectedNpc.id] ?? []), noteText])),
      }));
    } else {
      noteText = `${selectedNpc.name} gives nothing away; their preferences remain guarded.`;
    }

    setLogs((prev) => [
      {
        id: `inf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        round,
        actor: actor.name,
        target: selectedNpc.name,
        text: `Observed ${selectedNpc.name} (${disc.skill}): ${noteText}`,
        isSecret: true,
        gmDetail: `${disc.skill}: ${formatSecretRollText(secretRoll)}${
          degree === 'criticalFailure' ? ' (this impression is FALSE)' : ''
        }. True insight: ${disc.reveals}`,
      },
      ...prev,
    ]);
    advanceTurnTracking(actor.id);
  };

  const resolveInfluenceCheck = (
    pc: CharacterSheet,
    npcId: string,
    skill: SkillKey,
    dc: number,
    isHeroReroll = false,
    baselinePoints?: number
  ) => {
    if (finished || !canParticipate(pc)) return;
    if (!isHeroReroll && (actedThisRound.includes(pc.id) || pendingReroll)) return;

    const npc = scene.npcs.find((n) => n.id === npcId);
    if (!npc) return;

    const pointsBeforeRoll = baselinePoints ?? (pointsByNpc[npc.id] ?? 0);
    const check=resolveChallengeCheck(pc,skill,dc,()=>rollD20());
    if(!check)return;
    const {total,degree:deg,natural:nat,modifier:mod}=check;

    const delta =
      deg === 'criticalSuccess' ? 2 : deg === 'success' ? 1 : deg === 'criticalFailure' ? -1 : 0;

    setPointsByNpc((prev) => ({
      ...prev,
      [npc.id]: Math.max(0, pointsBeforeRoll + delta),
    }));

    playSfx(delta > 0 ? (deg === 'criticalSuccess' ? 'crit' : 'hit') : 'miss');

    setLogs((prev) => [
      {
        id: `inf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        round,
        actor: pc.name,
        target: npc.name,
        text: `${isHeroReroll ? '[Hero Point Reroll] ' : ''}${skill} vs ${npc.name}: rolled ${total} (d20=${nat} ${formatMod(mod)} vs DC ${dc}) → ${degreeLabel(deg)} (${delta > 0 ? `+${delta}` : delta} pts).`,
        degree: deg,
        delta,
      },
      ...prev,
    ]);

    if (!isHeroReroll && (deg === 'failure' || deg === 'criticalFailure') && (heroPointsByPc[pc.id] ?? 0) > 0) {
      setPendingReroll({
        pcId: pc.id,
        npcId: npc.id,
        skill,
        dc,
        prevPointsBeforeRoll: pointsBeforeRoll,
      });
    } else {
      setPendingReroll(null);
      if (!isHeroReroll) advanceTurnTracking(pc.id);
    }
  };

  const handleUseHeroReroll = () => {
    if (!pendingReroll) return;
    const pc = party.find((p) => p.id === pendingReroll.pcId);
    if (!pc) return;
    const rerollData = pendingReroll;
    setHeroPointsByPc((prev) => ({ ...prev, [pc.id]: Math.max(0, (prev[pc.id] ?? 1) - 1) }));
    resolveInfluenceCheck(
      pc,
      rerollData.npcId,
      rerollData.skill,
      rerollData.dc,
      true,
      rerollData.prevPointsBeforeRoll
    );
    advanceTurnTracking(pc.id);
  };

  const handleDeclineReroll = () => {
    if (!pendingReroll) return;
    const actorId = pendingReroll.pcId;
    setPendingReroll(null);
    advanceTurnTracking(actorId);
  };

  const handleFinish = () => {
    const flagsEarned: string[] = [];
    const noticedSeeds: string[] = [];
    const parts: string[] = [];

    for (const npc of scene.npcs) {
      const pts = pointsByNpc[npc.id] ?? 0;
      const unlocked = npc.thresholds.filter((t) => pts >= t.points);
      for (const u of unlocked) {
        flagsEarned.push(u.setsFlag);
        if (u.noticesSeedId) noticedSeeds.push(u.noticesSeedId);
      }
      parts.push(`${npc.name}: ${pts} pts${unlocked.length ? ` (${unlocked.map((u) => u.rewardTitle).join(', ')})` : ''}`);
    }

    // Parent checkpoint transition owns child checkpoint cleanup.
    onComplete({
      flagsEarned,
      noticedSeeds,
      summary: `Influence Parley concluded — ${parts.join(' · ')}.`,
      npcPoints: pointsByNpc,
      heroPointsByPc,
    });
  };

  const npcGridCols =
    scene.npcs.length >= 3 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2';

  return (
    <div className="space-y-2.5">
      {/* Header Banner */}
      <div className="rounded-xl overflow-hidden bg-[#1A1F2B] border border-white/10">
        {scene.backdropUrl && (
          <div className="h-16 sm:h-28 w-full relative">
            <img
              src={scene.backdropUrl}
              alt={scene.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-75"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/55 to-transparent" />
            <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-[#E5B85C] truncate">{scene.location}</div>
                <h2 className="font-display text-base sm:text-xl font-bold text-[#F3F4F6] truncate">{scene.title}</h2>
              </div>
              <div className="text-right tabular-nums shrink-0">
                <div className="text-xs font-semibold text-[#F3F4F6]">
                  R{Math.min(round, scene.totalRounds)}/{scene.totalRounds}
                </div>
                <div className="text-[10px] text-[#E5B85C]">
                  {finished ? 'Complete' : `${unactedParty.length}/${party.length} Ready`}
                </div>
              </div>
            </div>
          </div>
        )}
        <div className="px-3 py-2 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs sm:text-sm text-[#D1D5DB] leading-snug">{scene.narration}</p>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono tabular-nums text-[11px] text-[#62C38E] bg-[#11141B] border border-white/10 px-2 py-0.5 rounded">
                {unlockedMilestones}/{totalMilestones} Boons
              </span>
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                aria-label="How Influence Works"
                title="How Influence Works"
                className={`w-7 h-7 rounded-md border flex items-center justify-center cursor-pointer ${
                  showHelp
                    ? 'bg-[#D4A24C] text-[#11141B] border-[#D4A24C]'
                    : 'bg-[#11141B] text-[#E5B85C] border-white/15 hover:bg-white/5'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {showHelp && (
            <div className="rounded-lg bg-[#11141B] border border-white/10 px-2.5 py-1.5 text-[11px] text-[#B4BAC6] flex flex-wrap gap-x-3 gap-y-1">
              <span>
                <strong className="text-[#F3F4F6]">1.</strong> Tap a contact card
              </span>
              <span>
                <strong className="text-[#F3F4F6]">2.</strong> Pick <strong className="text-[#E5B85C]">Observe</strong> (secret hint) or <strong className="text-[#62C38E]">Persuade</strong> (+1 / +2 Crit)
              </span>
              <span>
                <strong className="text-[#F3F4F6]">3.</strong> Each agent takes 1 turn per round
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Step 1: Select Contact Cards (Horizontal swipe on mobile, Grid on md+) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] sm:text-[11px] uppercase tracking-wider text-[#9CA3AF] px-0.5">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Users className="w-3.5 h-3.5 text-[#D4A24C]" />
            <span>Step 1 · Select Contact</span>
          </span>
          <span className="normal-case">Tap to focus · Hold to inspect</span>
        </div>

        <div className={`flex md:grid ${npcGridCols} gap-2 overflow-x-auto no-scrollbar pb-0.5 snap-x`}>
          {scene.npcs.map((npc) => {
            const pts = pointsByNpc[npc.id] ?? 0;
            const isSelected = selectedNpc?.id === npc.id;
            const maxThreshold = Math.max(...npc.thresholds.map((t) => t.points), 2);
            const notes = discoveredNotes[npc.id] ?? [];
            const allEarned = npc.thresholds.length > 0 && npc.thresholds.every((t) => pts >= t.points);

            return (
              <button
                key={npc.id}
                type="button"
                {...longPressProps(() => ({
                  title: npc.name,
                  subtitle: npc.role,
                  badge: `${pts}/${maxThreshold} pts`,
                  accent: allEarned ? 'green' : 'gold',
                  stats: [
                    { label: 'Influence Points', value: `${pts} / ${maxThreshold}` },
                    {
                      label: 'Milestones',
                      value: `${npc.thresholds.filter((t) => pts >= t.points).length} / ${npc.thresholds.length}`,
                    },
                    { label: 'Clues Gathered', value: `${notes.length}` },
                  ],
                  sections: [
                    {
                      heading: 'Trust Milestones',
                      body: npc.thresholds
                        .map((th, i) =>
                          pts >= th.points
                            ? `• [${th.points} pts] UNLOCKED — ${th.rewardTitle}: ${th.rewardDescription}`
                            : `• [${th.points} pts] Trust Milestone ${i + 1} (Locked)`
                        )
                        .join('\n'),
                    },
                    ...(notes.length > 0
                      ? [{ heading: 'Impressions Gathered', body: notes.map((n) => `• “${n}”`).join('\n') }]
                      : [
                          {
                            heading: 'Observation',
                            body: 'No impressions gathered yet. Use a Secret Discovery skill to read this contact’s biases.',
                          },
                        ]),
                  ],
                }))}
                onClick={() => setSelectedNpcId(npc.id)}
                className={`min-w-[240px] sm:min-w-[260px] md:min-w-0 snap-start shrink-0 md:shrink text-left rounded-xl p-2.5 sm:p-3 border transition-colors space-y-2 cursor-pointer ${
                  isSelected
                    ? 'bg-[#1F2636] border-[#D4A24C] shadow-sm shadow-[#D4A24C]/10'
                    : 'bg-[#1A1F2B] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {npc.portraitUrl ? (
                      <img
                        src={npc.portraitUrl}
                        alt={npc.name}
                        referrerPolicy="no-referrer"
                        className={`w-11 h-11 rounded-full object-cover object-top shrink-0 bg-[#11141B] ring-2 ${
                          isSelected ? 'ring-[#E5B85C]' : 'ring-white/20'
                        }`}
                      />
                    ) : (
                      <div
                        className={`w-11 h-11 rounded-full flex items-center justify-center font-display font-bold text-xs text-[#F3F4F6] bg-[#2A3347] shrink-0 ring-2 ${
                          isSelected ? 'ring-[#E5B85C]' : 'ring-white/20'
                        }`}
                      >
                        {getCharacterInitials(npc.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-display text-sm md:text-base font-bold text-[#F3F4F6] truncate">
                        {npc.name}
                      </h3>
                      <div className="text-[11px] text-[#9CA3AF] truncate">{npc.role}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-[10px] font-semibold uppercase tracking-wider ${
                        allEarned ? 'text-[#62C38E]' : isSelected ? 'text-[#E5B85C]' : 'text-[#6B7280]'
                      }`}
                    >
                      {allEarned ? 'Boon Earned' : isSelected ? 'Speaking Now' : 'Select'}
                    </div>
                    <div className="text-xs font-mono font-bold tabular-nums text-[#F3F4F6] mt-0.5">
                      {pts} / {maxThreshold} pts
                    </div>
                  </div>
                </div>

                {/* Segmented Influence Points Bar */}
                <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${maxThreshold}, minmax(0, 1fr))` }}>
                  {Array.from({ length: maxThreshold }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-1.5 rounded-sm transition-colors ${
                        idx < pts ? (allEarned ? 'bg-[#62C38E]' : 'bg-[#D4A24C]') : 'bg-white/10'
                      }`}
                    />
                  ))}
                </div>

                {/* Thresholds — Locked rewards stay hidden until earned */}
                <div className="space-y-1">
                  {npc.thresholds.map((th, idx) => {
                    const unlocked = pts >= th.points;
                    return (
                      <div
                        key={th.setsFlag}
                        className={`text-xs leading-snug ${unlocked ? 'text-[#62C38E]' : 'text-[#9CA3AF]'}`}
                      >
                        <span className="font-mono tabular-nums text-[11px]">[{th.points} pts]</span>{' '}
                        {unlocked ? (
                          <>
                            <strong className="text-[#62C38E]">{th.rewardTitle}:</strong> {th.rewardDescription}
                          </>
                        ) : (
                          <>
                            <span className="italic text-[#6B7280]">
                              Trust Milestone {idx + 1} — Reach {th.points} pts to unlock
                            </span>
                            {dmMode && (
                              <span className={`block ${DM_DIM_TEXT_CLASS}`}>
                                <DmTag /> {th.rewardTitle}: {th.rewardDescription}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Gathered Impressions */}
                {notes.length > 0 && (
                  <div className="pt-1.5 border-t border-white/10 space-y-0.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#E5B85C] flex items-center gap-1">
                      <EyeOff className="w-3 h-3" />
                      <span>Impressions Gathered</span>
                    </div>
                    {notes.map((n, idx) => (
                      <p key={idx} className="text-xs text-[#D1D5DB] italic">
                        “{n}”
                      </p>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Latest Roll Outcome Feedback Banner */}
      {latestLog && (
        <div
          className={`rounded-lg px-3 py-2 border text-xs leading-relaxed flex items-start justify-between gap-2 ${
            latestLog.isSecret
              ? 'bg-[#D4A24C]/10 border-[#D4A24C]/35 text-[#E5B85C]'
              : latestLog.degree === 'criticalSuccess' || latestLog.degree === 'success'
              ? 'bg-[#62C38E]/10 border-[#62C38E]/35 text-[#D1D5DB]'
              : 'bg-[#1A1F2B] border-white/15 text-[#B4BAC6]'
          }`}
        >
          <div>
            <span className="font-mono text-[11px] text-[#9CA3AF] mr-1.5">Latest · R{latestLog.round}</span>
            <strong className="text-[#F3F4F6]">{latestLog.actor}:</strong>{' '}
            <span className={latestLog.isSecret ? 'italic text-[#E5B85C]' : latestLog.degree ? degreeColorClass(latestLog.degree) : ''}>
              {latestLog.text}
            </span>
            {dmMode && latestLog.gmDetail && (
              <span className={`block mt-0.5 ${DM_DIM_TEXT_CLASS}`}>
                <DmTag /> {latestLog.gmDetail}
              </span>
            )}
          </div>
          {logs.length > 1 && (
            <button
              type="button"
              onClick={() => setShowLogHistory((v) => !v)}
              className="text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] underline shrink-0"
            >
              {showLogHistory ? 'Hide Log' : `History (${logs.length})`}
            </button>
          )}
        </div>
      )}

      {/* Hero Point Reroll Banner */}
      {pendingReroll && (
        <div className="rounded-lg bg-[#D4A24C]/15 border border-[#D4A24C]/55 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs md:text-sm text-[#F3F4F6]">
            <strong className="text-[#E5B85C]">Hero Point Available:</strong>{' '}
            Spend 1 Hero Point for{' '}
            <strong>{party.find((p) => p.id === pendingReroll.pcId)?.name ?? 'Agent'}</strong> to reroll this failed{' '}
            <span className="capitalize">{pendingReroll.skill}</span> check?
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUseHeroReroll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Spend Hero Point</span>
            </button>
            <button
              type="button"
              onClick={handleDeclineReroll}
              className="px-3 py-1.5 min-h-[36px] rounded-md bg-white/10 hover:bg-white/15 text-xs text-[#F3F4F6] cursor-pointer"
            >
              Keep Result
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Party Actor Selector & Two-Column Action Panel */}
      {!finished && !pendingReroll && selectedNpc && (
        <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#E5B85C] font-semibold">
                Step 2 · Act Toward {selectedNpc.name} (Round {round} of {scene.totalRounds})
              </div>
              <div className="text-xs text-[#9CA3AF]">
                {unactedParty.length} of {party.length} agents still have their action this round.
              </div>
            </div>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => setFinished(true)}
                className="px-2.5 py-1 min-h-[30px] rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
              >
                Conclude Early
              </button>
            )}
          </div>

          {/* Single-Row Agent Picker */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[11px] text-[#9CA3AF] shrink-0">Agent:</span>
            <button
              type="button"
              {...longPressProps(() => ({
                title: 'Auto (Best Bonus)',
                subtitle: 'Smart Skill Selection',
                accent: 'gold',
                sections: [
                  {
                    heading: 'How Auto Works',
                    body: 'Automatically picks whichever unacted squad member has the highest modifier for the chosen Discovery or Influence skill.',
                  },
                ],
              }))}
              onClick={() => setSelectedPcId('auto')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isAutoBest
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
              }`}
              title="Automatically pick the remaining party member with the highest bonus for each skill"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Auto</span>
            </button>
            {party.map((pc) => {
              const done = actedThisRound.includes(pc.id);
              const active = !isAutoBest && selectedPc?.id === pc.id;
              return (
                <button
                  key={pc.id}
                  type="button"
                  disabled={done}
                  {...longPressProps(() => buildCharacterInspect(pc))}
                  onClick={() => setSelectedPcId(pc.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[32px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    done
                      ? 'bg-white/5 text-[#6B7280] cursor-not-allowed'
                      : active
                      ? 'bg-[#D4A24C] text-[#11141B] cursor-pointer'
                      : 'bg-[#11141B] text-[#F3F4F6] border border-white/10 cursor-pointer'
                  }`}
                >
                  {done ? (
                    <Check className="w-3.5 h-3.5 text-[#62C38E] shrink-0" />
                  ) : pc.portraitUrl ? (
                    <img
                      src={pc.portraitUrl}
                      alt={pc.name}
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover object-top shrink-0"
                    />
                  ) : (
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-[#F3F4F6] shrink-0"
                      style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                    >
                      {getCharacterInitials(pc.name)}
                    </span>
                  )}
                  <span className={done ? 'line-through' : ''}>{pc.name}</span>
                </button>
              );
            })}
          </div>

          {canAct && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Column A: Secret Discovery */}
              <div className="rounded-lg bg-[#151923] border border-white/10 p-2.5 space-y-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Option A · Observe {selectedNpc.name} (Secret)</span>
                  </div>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                    Hidden roll to read quirks &amp; biases. Grants clues, not Influence points.
                  </p>
                </div>
                <div className="space-y-1.5">
                  {selectedNpc.discoverySkills.map((disc, idx) => {
                    const actor = resolveActorForSkill(disc.skill);
                    if (!actor) return null;
                    return (
                      <button
                        key={idx}
                        type="button"
                        {...longPressProps(() => ({
                          title: `Observe via ${disc.skill}`,
                          subtitle: `Secret Discovery · ${selectedNpc.name}`,
                          badge: formatMod(challengeModifier(actor,disc.skill)),
                          accent: 'gold',
                          stats: [
                            { label: 'Agent', value: actor.name },
                            { label: 'Modifier', value: formatMod(challengeModifier(actor,disc.skill)) },
                            { label: 'Check Type', value: 'Secret Roll' },
                          ],
                          sections: [
                            {
                              heading: 'Discovery Rules',
                              body: 'Rolls secretly behind the GM screen to uncover weaknesses, biases, or preferred approaches. Critical Failure can produce plausible misinformation.',
                            },
                          ],
                        }))}
                        onClick={() => handleSecretDiscovery(actor, disc)}
                        className="w-full text-left px-3 py-2 min-h-[40px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-white/10 hover:border-[#D4A24C]/45 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <span className="text-[#F3F4F6] font-medium capitalize">
                          Study via {disc.skill}
                        </span>
                        <span className="font-mono tabular-nums text-[#E5B85C] shrink-0">
                          {isAutoBest ? `${actor.name} · ` : ''}
                          {formatMod(challengeModifier(actor,disc.skill))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Column B: Open Influence Checks */}
              <div className="rounded-lg bg-[#151923] border border-white/10 p-2.5 space-y-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#62C38E] flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Option B · Persuade {selectedNpc.name} (Open)</span>
                  </div>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                    Success +1 pt · Critical Success +2 pts · Critical Failure -1 pt.
                  </p>
                </div>
                <div className="space-y-1.5">
                  {selectedNpc.influenceSkills.map((rawInf, idx) => {
                    // Skip DCs the scenario already adjusted (they differ from the NPC's usual influence DC).
                    const dcs = selectedNpc.influenceSkills.map((x) => x.dc);
                    const usualDc = dcs.sort((a, b) => dcs.filter((v) => v === b).length - dcs.filter((v) => v === a).length)[0];
                    const adj = rawInf.dc === usualDc ? influenceDcFor(selectedNpc, rawInf.skill, rawInf.dc) : { dc: rawInf.dc, note: undefined };
                    const inf = { ...rawInf, dc: adj.dc, note: adj.note ? `${rawInf.note ? `${rawInf.note}; ` : ''}${adj.note}` : rawInf.note };
                    const actor = resolveActorForSkill(inf.skill);
                    if (!actor) return null;
                    return (
                      <button
                        key={idx}
                        type="button"
                        {...longPressProps(() => ({
                          title: `Influence via ${inf.skill}`,
                          subtitle: `Open Persuasion · ${selectedNpc.name}`,
                          badge: `${formatMod(challengeModifier(actor,inf.skill))} vs DC ${inf.dc}`,
                          accent: 'green',
                          stats: [
                            { label: 'Agent', value: actor.name },
                            { label: 'Modifier', value: formatMod(challengeModifier(actor,inf.skill)) },
                            { label: 'Target DC', value: `${inf.dc}` },
                          ],
                          sections: [
                            ...(inf.note ? [{ heading: 'Approach Context', body: inf.note }] : []),
                            {
                              heading: 'PF2e Influence Outcomes',
                              body: 'Critical Success: +2 Influence Points\nSuccess: +1 Influence Point\nFailure: 0 points (eligible for Hero Point reroll)\nCritical Failure: -1 Influence Point',
                            },
                          ],
                        }))}
                        onClick={() => resolveInfluenceCheck(actor, selectedNpc.id, inf.skill, inf.dc)}
                        className="w-full text-left px-3 py-2 min-h-[40px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-white/10 hover:border-[#62C38E]/45 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <div>
                          <div className="text-[#F3F4F6] font-medium capitalize">{inf.skill}</div>
                          {inf.note && <div className="text-[11px] text-[#9CA3AF]">{inf.note}</div>}
                        </div>
                        <span className="font-mono tabular-nums text-[#62C38E] shrink-0">
                          {isAutoBest ? `${actor.name} · ` : ''}
                          {formatMod(challengeModifier(actor,inf.skill))} vs DC {inf.dc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Finish Banner */}
      {finished && (
        <div className="rounded-xl bg-[#1F2636] border border-[#D4A24C]/55 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F3F4F6]">
              <CheckCircle2 className="w-4 h-4 text-[#62C38E] shrink-0" />
              <span>Influence Encounter Complete</span>
            </div>
            <p className="text-xs text-[#B4BAC6]">
              {unlockedMilestones > 0
                ? `Your squad unlocked ${unlockedMilestones} of ${totalMilestones} rapport boons. Record your earned goodwill to continue.`
                : 'Your time with these contacts concludes. Record your impressions and continue your mission.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleFinish}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold shrink-0 cursor-pointer"
          >
            <span>Record Influence Results</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Expandable Parley Transcript */}
      {showLogHistory && logs.length > 0 && (
        <div className="rounded-xl bg-[#11141B] border border-white/10 p-3 space-y-1 max-h-44 overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className="text-xs leading-relaxed">
              <span className="text-[#9CA3AF] font-mono">R{l.round} ·</span>{' '}
              <strong className="text-[#F3F4F6]">{l.actor}</strong>{' '}
              <span className={l.isSecret ? 'text-[#E5B85C] italic' : l.degree ? degreeColorClass(l.degree) : 'text-[#B4BAC6]'}>
                {l.text}
              </span>
              {dmMode && l.gmDetail && (
                <span className={`block ${DM_DIM_TEXT_CLASS}`}>
                  <DmTag /> {l.gmDetail}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
