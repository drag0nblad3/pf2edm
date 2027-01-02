import { plainSkillDice, type SkillDiceFor } from '../lib/campaigns/sessionFortune';
import type {CheckPlace} from '../lib/rules/exploration/courteousComeback';
import { ReadMore } from './ReadMore';
import {StoryText} from './StoryText';
import {influenceDcFor,challengePointDelta,influenceAwards} from '../lib/campaigns/socialChallengeProgress';
import {knowledgeStat} from '../lib/campaigns/fittingLore';
import {canParticipate,bestChallengeActor,challengeModifier,resolveChallengeCheck} from '../lib/campaigns/challengeChecks';
import {readChallengeCheckpoint,saveChallengeCheckpoint} from '../lib/campaigns/challengeCheckpoint';
import React, { useEffect, useRef, useState } from 'react';
import { Sheet, TapNotice, revealAfterChoice } from './Sheet';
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
import { CharacterSheet, DegreeOfSuccess, InfluenceNpc, InfluenceScene, SkillKey } from '../types/pf2e';
import {
  degreeColorClass,
  degreeLabel,
  formatMod,
  rollD20,
  rollSecretCheck,
  formatSecretRollText,
} from '../lib/pf2eRules';
import { DM_DIM_TEXT_CLASS, DmTag, useDmMode } from '../lib/dmMode';
import { playSfx } from '../lib/sfx';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect, useInspect } from './InspectOverlay';
import { CheckLine } from './CheckLine';
import { ResolvedArtImg, ResolvedAvatar } from './ResolvedArtImg';

interface InfluenceSubsystemProps {
  scene: InfluenceScene;
  party: CharacterSheet[];
  storageKey?: string;
  /** The settlement this takes place in, for Courteous Comeback. */
  comebackPlace?: () => CheckPlace | undefined;
  skillDice?: SkillDiceFor;
  onComeback?: (actorId: string, place: CheckPlace) => void;
  resolveNpcPortrait?: (npcId?: string, speakerName?: string) => string | null;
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


export {influenceDcFor} from '../lib/campaigns/socialChallengeProgress';

export const InfluenceSubsystem: React.FC<InfluenceSubsystemProps> = ({
  scene,
  party,
  storageKey,
  comebackPlace,
  skillDice = plainSkillDice,
  onComeback,
  resolveNpcPortrait,
  onComplete,
}) => {
  const [saved]=useState(()=>readChallengeCheckpoint<SavedInfluenceState>(storageKey,v=>Number.isFinite(v.round)&&!!v.pointsByNpc));

  const { dmMode } = useDmMode();
  const [round, setRound] = useState<number>(() => saved?.round ?? 1);
  const [actedThisRound, setActedThisRound] = useState<string[]>(() => saved?.actedThisRound ?? []);
  const [selectedPcId, setSelectedPcId] = useState<string>('auto');
  const actionPanel = useRef<HTMLDivElement>(null);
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
    saveChallengeCheckpoint<SavedInfluenceState>(storageKey,{round,actedThisRound,selectedNpcId,pointsByNpc,discoveredNotes,heroPointsByPc,logs,finished,pendingReroll,});
  }, [storageKey, round, actedThisRound, selectedNpcId, pointsByNpc, discoveredNotes, heroPointsByPc, logs, finished, pendingReroll]);

  useEffect(()=>{if(!finished&&!party.some(canParticipate)){setPendingReroll(null);setFinished(true);}},[finished,party]);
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

  /** Reading somebody: the skill, or a Lore about who they are. */
  const observeStat = (pc: CharacterSheet, disc: { skill: SkillKey; dc: number }, npc: InfluenceNpc) =>
    knowledgeStat(pc, { skill: disc.skill, dc: disc.dc, about: `Study ${npc.name}, ${npc.role}` });
  const resolveObserver = (disc: { skill: SkillKey; dc: number }, npc: InfluenceNpc): CharacterSheet | undefined => {
    if (!isAutoBest) return resolveActorForSkill(disc.skill);
    const odds = (pc: CharacterSheet) => { const s = observeStat(pc, disc, npc); return s.modifier - s.dc; };
    return unactedParty.filter((pc) => canParticipate(pc) && pc.skills?.[disc.skill]).sort((a, b) => odds(b) - odds(a))[0];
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
    const stat = observeStat(actor, disc, selectedNpc);
    const secretRoll = rollSecretCheck(stat.modifier, stat.dc);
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
        text: `Observed ${selectedNpc.name} (${stat.label}): ${noteText}`,
        isSecret: true,
        gmDetail: `${stat.label}: ${formatSecretRollText(secretRoll)}${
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
    // A Hero Point is already a fortune effect.
    const dice=(isHeroReroll?plainSkillDice:skillDice)(pc.id);
    const check=resolveChallengeCheck(pc,skill,dc,dice.roll,isHeroReroll||dice.lucky?undefined:comebackPlace?.());
    if(!check)return;
    const comeback=check.comeback;
    if(comeback)onComeback?.(pc.id,comeback);
    const {total,degree:deg,natural:nat,modifier:mod}=check;

    const delta = challengePointDelta(deg);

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
        text: `${isHeroReroll ? '[Hero Point Reroll] ' : comeback ? '[Courteous Comeback] ' : ''}${skill} vs ${npc.name}: rolled ${total} (d20=${nat} ${formatMod(mod)} vs DC ${dc}) → ${degreeLabel(deg)} (${delta > 0 ? `+${delta}` : delta} pts).`,
        degree: deg,
        delta,
      },
      ...prev,
    ]);

    if (!isHeroReroll && !comeback && !dice.lucky && (deg === 'failure' || deg === 'criticalFailure') && (heroPointsByPc[pc.id] ?? 0) > 0) {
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
    const {flagsEarned,noticedSeeds,parts}=influenceAwards(scene,pointsByNpc);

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

  /** Rewards earned from a contact and what the party has noticed. Locked rewards stay hidden until earned. */
  const trustNotes = (npc: InfluenceScene['npcs'][number]) => {
    const points = pointsByNpc[npc.id] ?? 0, notes = discoveredNotes[npc.id] ?? [];
    return (
      <div className="space-y-1 text-xs leading-snug">
        <p className="md:hidden text-[#9CA3AF]">{npc.name} · {npc.role}</p>
        {npc.thresholds.map((th) => points >= th.points ? (
          <p key={th.setsFlag} className="text-[#62C38E]"><strong>{th.rewardTitle}:</strong> {th.rewardDescription}</p>
        ) : (
          <div key={th.setsFlag}>
            <p className="text-[#9CA3AF]">Next boon at {th.points} points</p>
            {dmMode && <p className={DM_DIM_TEXT_CLASS}><DmTag /> {th.rewardTitle}: {th.rewardDescription}</p>}
          </div>
        ))}
        {notes.map((n, idx) => <p key={idx} className="text-[#E5B85C] italic"><EyeOff className="inline w-3 h-3 mr-1" />“{n}”</p>)}
      </div>
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="rounded-xl overflow-hidden bg-[#1A1F2B] border border-white/10">
        {scene.backdropUrl && (
          <div className="h-11 md:h-28 w-full relative">
            <ResolvedArtImg
              src={scene.backdropUrl}
              alt={scene.title}
              className="w-full h-full object-cover opacity-75"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/55 to-transparent" />
            <div className="absolute bottom-1 md:bottom-2 left-3 right-3 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-[#E5B85C] truncate">{scene.location}</div>
                <h2 className="max-md:hidden font-display text-xl font-bold text-[#F3F4F6] truncate">{scene.title}</h2>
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
            <ReadMore lines={3} className="min-w-0 text-[13px] md:text-sm text-[#D1D5DB] leading-snug"><StoryText text={scene.narration}/></ReadMore>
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
        <div className="max-md:hidden flex items-center justify-between text-[11px] uppercase tracking-wider text-[#9CA3AF] px-0.5">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Users className="w-3.5 h-3.5 text-[#D4A24C]" />
            <span>Step 1 · Select Contact</span>
          </span>
          <span className="normal-case">Tap to focus · Hold to inspect</span>
        </div>

        <div className={`flex md:grid ${npcGridCols} gap-1.5 md:gap-2 overflow-x-auto no-scrollbar pb-0.5 snap-x`}>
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
                onClick={() => { setSelectedNpcId(npc.id); revealAfterChoice(actionPanel); }}
                className={`max-md:flex-1 min-w-[108px] md:min-w-0 snap-start text-left rounded-xl p-2 md:p-3 border transition-colors space-y-2 cursor-pointer ${
                  isSelected
                    ? 'bg-[#1F2636] border-[#D4A24C] shadow-sm shadow-[#D4A24C]/10'
                    : 'bg-[#1A1F2B] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex max-md:flex-col items-start max-md:items-center max-md:text-center justify-between gap-1 md:gap-2">
                  <div className="flex max-md:flex-col items-center gap-1 md:gap-2.5 min-w-0 max-md:w-full">
                    <ResolvedAvatar
                      src={npc.portraitUrl || resolveNpcPortrait?.(npc.id, npc.name)}
                      name={npc.name}
                      color="#2A3347"
                      bgClassName="bg-[#11141B]"
                      textClassName="text-xs"
                      className={`w-11 h-11 rounded-full shrink-0 ring-2 ${
                        isSelected ? 'ring-[#E5B85C]' : 'ring-white/20'
                      }`}
                    />
                    <div className="min-w-0 max-md:w-full">
                      <h3 className="max-md:font-sans max-md:text-xs md:text-base md:font-display font-bold text-[#F3F4F6] md:truncate leading-tight">
                        {npc.name}
                      </h3>
                      <div className="max-md:hidden text-[11px] text-[#9CA3AF] truncate">{npc.role}</div>
                    </div>
                  </div>
                  <div className="md:text-right shrink-0">
                    <div
                      className={`max-md:hidden text-[10px] font-semibold uppercase tracking-wider ${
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

                <div className="max-md:hidden">{trustNotes(npc)}</div>
              </button>
            );
          })}
        </div>
        {/* Phones: cards stay small, so what this contact has given or let slip shows once, below them. */}
        {selectedNpc && <div className="md:hidden px-1">{trustNotes(selectedNpc)}</div>}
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
              <StoryText text={latestLog.text}/>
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

      <TapNotice noticeKey={pendingReroll ? null : latestLog?.id} tone="plain">
        {latestLog && <><strong>{latestLog.actor}:</strong> <StoryText text={latestLog.text}/></>}
      </TapNotice>

      {/* Hero Point Reroll Banner */}
      {pendingReroll && (
        <Sheet title="Reroll with a Hero Point?">
        {latestLog && <p className="text-sm text-[#D1D5DB]"><strong>{latestLog.actor}:</strong> <StoryText text={latestLog.text}/></p>}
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
        </Sheet>
      )}

      {/* Step 2: Party Actor Selector & Two-Column Action Panel */}
      {!finished && !pendingReroll && selectedNpc && (
        <div ref={actionPanel} className="scroll-mt-14 scroll-mb-16 rounded-xl bg-[#1A1F2B] border border-white/10 p-2.5 md:p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/10">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#E5B85C] font-semibold">
                <span className="max-md:hidden">Step 2 · Act toward {selectedNpc.name} · </span>Round {round} of {scene.totalRounds}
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
              <div className="md:rounded-lg md:bg-[#151923] md:border border-white/10 md:p-2.5 space-y-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Observe (secret)</span>
                  </div>
                  <p className={`text-[11px] text-[#9CA3AF] mt-0.5${logs.length ? ' max-md:hidden' : ''}`}>
                    Hidden roll to read quirks &amp; biases. Grants clues, not Influence points.
                  </p>
                </div>
                <div className="space-y-1.5">
                  {selectedNpc.discoverySkills.map((disc, idx) => {
                    const actor = resolveObserver(disc, selectedNpc);
                    if (!actor) return null;
                    const stat = observeStat(actor, disc, selectedNpc);
                    return (
                      <button
                        key={idx}
                        type="button"
                        {...longPressProps(() => ({
                          title: `Observe via ${stat.label}`,
                          subtitle: `Secret Discovery · ${selectedNpc.name}`,
                          badge: formatMod(stat.modifier),
                          accent: 'gold',
                          stats: [
                            { label: 'Agent', value: actor.name },
                            { label: 'Modifier', value: formatMod(stat.modifier) },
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
                          Study via {stat.label}
                        </span>
                        <span className="font-mono tabular-nums text-[#E5B85C] shrink-0">
                          {isAutoBest ? `${actor.name} · ` : ''}
                          {formatMod(stat.modifier)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Column B: Open Influence Checks */}
              <div className="md:rounded-lg md:bg-[#151923] md:border border-white/10 md:p-2.5 space-y-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#62C38E] flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Persuade (open)</span>
                  </div>
                  <p className={`text-[11px] text-[#9CA3AF] mt-0.5${logs.length ? ' max-md:hidden' : ''}`}>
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
                        <CheckLine actor={isAutoBest ? actor.name : undefined} modifier={challengeModifier(actor,inf.skill)} dc={inf.dc}
                          className="text-[#62C38E] max-w-[65%] shrink-0"/>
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
                <StoryText text={l.text}/>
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
