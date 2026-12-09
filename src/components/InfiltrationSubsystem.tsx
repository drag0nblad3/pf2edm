import {canParticipate,bestChallengeActor,challengeModifier,resolveChallengeCheck} from '../lib/campaigns/challengeChecks';
import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { CharacterSheet, InfiltrationScene, SkillKey } from '../types/pf2e';
import {
  degreeColorClass,
  degreeLabel,
  evaluateDegreeOfSuccess,
  formatMod,
  rollD20,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';

export interface InfiltrationCompletePayload {
  clean: boolean;
  awarenessFinal: number;
  infiltrationPointsFinal: number;
  flagsEarned: string[];
  lootEarned: Array<{ name: string; gpValue: number; description: string }>;
  heroPointsByPc: Record<string, number>;
  minutesElapsed: number;
}

interface InfiltrationSubsystemProps {
  scene: InfiltrationScene;
  party: CharacterSheet[];
  storageKey?: string;
  onComplete: (payload: InfiltrationCompletePayload) => void;
}

interface InfilLogEntry {
  id: string;
  beat: number;
  actor: string;
  text: string;
  degree?: 'criticalSuccess' | 'success' | 'failure' | 'criticalFailure';
}

interface PendingHeroReroll {
  pcId: string;
  obstacleId: string;
  approachId: string;
  label: string;
  skill: SkillKey;
  dc: number;
  awarenessDeltaOnCrit?: number;
}

interface PersistedInfilState {
  pendingReroll?:PendingHeroReroll|null;
  vectorId: string | null;
  beat: number;
  awareness: number;
  infiltrationPoints: number;
  obstacleProgress: Record<string, number>;
  clearedObstacleIds: string[];
  actedIds: string[];
  flagsEarned: string[];
  lootEarned: Array<{ name: string; gpValue: number; description: string }>;
  heroPoints: Record<string, number>;
  outcome: 'active' | 'clean' | 'blown';
  logs: InfilLogEntry[];
}

export const InfiltrationSubsystem: React.FC<InfiltrationSubsystemProps> = ({
  scene,
  party,
  storageKey,
  onComplete,
}) => {
  const restored = useMemo<PersistedInfilState | null>(() => {
    if (!storageKey) return null;
    try {
      const raw = campaignStorage.getItem(storageKey);
      if (!raw) return null;
      return JSON.parse(raw) as PersistedInfilState;
    } catch {
      return null;
    }
  }, [storageKey]);

  const [vectorId, setVectorId] = useState<string | null>(restored?.vectorId ?? null);
  const [beat, setBeat] = useState<number>(restored?.beat ?? 1);
  const [awareness, setAwareness] = useState<number>(restored?.awareness ?? 0);
  const [infiltrationPoints, setInfiltrationPoints] = useState<number>(restored?.infiltrationPoints ?? 0);
  const [obstacleProgress, setObstacleProgress] = useState<Record<string, number>>(restored?.obstacleProgress ?? {});
  const [clearedObstacleIds, setClearedObstacleIds] = useState<string[]>(restored?.clearedObstacleIds ?? []);
  const [actedIds, setActedIds] = useState<string[]>(restored?.actedIds ?? []);
  const [flagsEarned, setFlagsEarned] = useState<string[]>(restored?.flagsEarned ?? []);
  const [lootEarned, setLootEarned] = useState<Array<{ name: string; gpValue: number; description: string }>>(
    restored?.lootEarned ?? [],
  );
  const [heroPoints, setHeroPoints] = useState<Record<string, number>>(
    restored?.heroPoints ?? Object.fromEntries(party.map((p) => [p.id, p.heroPoints ?? 1])),
  );
  const [outcome, setOutcome] = useState<'active' | 'clean' | 'blown'>(restored?.outcome ?? 'active');
  const [logs, setLogs] = useState<InfilLogEntry[]>(restored?.logs ?? []);
  const [activeObstacleId, setActiveObstacleId] = useState<string>(scene.obstacles[0]?.id ?? '');
  const [selectedPcId, setSelectedPcId] = useState<string>('AUTO_BEST');
  const [pendingReroll, setPendingReroll] = useState<PendingHeroReroll | null>(restored?.pendingReroll??null);

  useEffect(() => {
    if (!storageKey) return;
    try {
      const payload: PersistedInfilState = {
        vectorId,
        beat,
        awareness,
        infiltrationPoints,
        obstacleProgress,
        clearedObstacleIds,
        actedIds,
        flagsEarned,
        lootEarned,
        heroPoints,
        outcome,
        logs,
        pendingReroll,
      };
      campaignStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    storageKey,
    vectorId,
    beat,
    awareness,
    infiltrationPoints,
    obstacleProgress,
    clearedObstacleIds,
    actedIds,
    flagsEarned,
    lootEarned,
    heroPoints,
    outcome,
    logs,
    pendingReroll,
  ]);

  const unactedParty = useMemo(() => party.filter((p) => canParticipate(p)&&!actedIds.includes(p.id)), [party, actedIds]);
  const isAutoBest = selectedPcId === 'AUTO_BEST';
  const activeObstacle = scene.obstacles.find((o) => o.id === activeObstacleId) ?? scene.obstacles[0];

  const triggeredThresholds = useMemo(
    () => scene.awarenessThresholds.filter((t) => awareness >= t.points),
    [scene.awarenessThresholds, awareness],
  );

  const handlePickVector = (vec: InfiltrationScene['entryVectors'][number]) => {
    playSfx('click');
    setVectorId(vec.id);
    setAwareness(vec.startingAwareness);
    if (vec.setsFlag) {
      setFlagsEarned((prev) => (prev.includes(vec.setsFlag!) ? prev : [...prev, vec.setsFlag!]));
    }
    const matchingObs = scene.obstacles.find((o) => o.wing === vec.id) ?? scene.obstacles[0];
    if (matchingObs) setActiveObstacleId(matchingObs.id);
    setLogs((prev) => [
      {
        id: `inf-vec-${Date.now()}`,
        beat: 1,
        actor: 'Operation Plan',
        text: `Entry Vector selected: ${vec.label} (Starting Awareness: ${vec.startingAwareness}/${scene.maxAwareness}).`,
      },
      ...prev,
    ]);
  };

  const resolveAttempt = (
    pc: CharacterSheet,
    obstacleId: string,
    approach: { id: string; label: string; skill: SkillKey; dc: number; flavor: string; awarenessDeltaOnCrit?: number },
    isReroll = false,
  ) => {
    const obs = scene.obstacles.find((o) => o.id === obstacleId);
    if (!obs || outcome !== 'active' || !canParticipate(pc) || (!isReroll&&(actedIds.includes(pc.id)||pendingReroll))) return;

    const check=resolveChallengeCheck(pc,approach.skill,approach.dc,()=>rollD20());
    if(!check)return;
    const {total,degree:deg}=check;

    let ipGain = 0;
    let awareDelta = 0;
    if (deg === 'criticalSuccess') {
      ipGain = 2;
      awareDelta = approach.awarenessDeltaOnCrit ?? -1;
      playSfx('victory');
    } else if (deg === 'success') {
      ipGain = 1;
      playSfx('click');
    } else if (deg === 'failure') {
      awareDelta = 1;
      playSfx('miss');
    } else {
      awareDelta = 2;
      playSfx('miss');
    }

    if (!isReroll && (deg === 'failure' || deg === 'criticalFailure') && (heroPoints[pc.id] ?? 0) > 0) {
      setPendingReroll({
        pcId: pc.id,
        obstacleId,
        approachId: approach.id,
        label: approach.label,
        skill: approach.skill,
        dc: approach.dc,
        awarenessDeltaOnCrit: approach.awarenessDeltaOnCrit,
      });
    } else {
      setPendingReroll(null);
    }

    const nextAware = Math.max(0, awareness + awareDelta);
    const nextObsProg = (obstacleProgress[obs.id] ?? 0) + ipGain;
    const newlyCleared = !clearedObstacleIds.includes(obs.id) && nextObsProg >= obs.pointsRequired;
    const nextCleared = newlyCleared ? [...clearedObstacleIds, obs.id] : clearedObstacleIds;
    const nextIp = infiltrationPoints + ipGain;

    const newFlags = [...flagsEarned];
    if (newlyCleared && obs.setsFlagOnClear && !newFlags.includes(obs.setsFlagOnClear)) {
      newFlags.push(obs.setsFlagOnClear);
    }
    for (const th of scene.awarenessThresholds) {
      if (nextAware >= th.points && th.setsFlag && !newFlags.includes(th.setsFlag)) {
        newFlags.push(th.setsFlag);
      }
    }

    const newLoot = [...lootEarned];
    if (newlyCleared && obs.lootFound && !newLoot.some((l) => l.name === obs.lootFound!.name)) {
      newLoot.push(obs.lootFound);
    }

    let nextOutcome: 'active' | 'clean' | 'blown' = 'active';
    if (nextAware >= scene.maxAwareness) {
      nextOutcome = 'blown';
      if (!newFlags.includes(scene.blownCoverFlag)) newFlags.push(scene.blownCoverFlag);
    } else if (nextIp >= scene.targetInfiltrationPoints) {
      nextOutcome = 'clean';
      if (!newFlags.includes(scene.cleanInfiltrationFlag)) newFlags.push(scene.cleanInfiltrationFlag);
      for (const bf of scene.cleanBonusFlags ?? []) {
        if (!newFlags.includes(bf)) newFlags.push(bf);
      }
      if (scene.cleanLoot && !newLoot.some((l) => l.name === scene.cleanLoot!.name)) {
        newLoot.push(scene.cleanLoot);
      }
    }

    const nextActed = isReroll ? actedIds : actedIds.includes(pc.id) ? actedIds : [...actedIds, pc.id];
    const allActed = party.filter(canParticipate).every(p=>nextActed.includes(p.id));

    setAwareness(nextAware);
    setInfiltrationPoints(nextIp);
    setObstacleProgress((prev) => ({ ...prev, [obs.id]: nextObsProg }));
    setClearedObstacleIds(nextCleared);
    setFlagsEarned(newFlags);
    setLootEarned(newLoot);
    setOutcome(nextOutcome);

    if (nextOutcome === 'active' && allActed) {
      setActedIds([]);
      setBeat((b) => b + 1);
    } else {
      setActedIds(nextActed);
    }

    const deltaText =
      ipGain > 0 && awareDelta < 0
        ? `+${ipGain} IP & ${awareDelta} Awareness`
        : ipGain > 0
          ? `+${ipGain} IP`
          : `+${awareDelta} Awareness`;

    setLogs((prev) => [
      {
        id: `inf-log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        beat,
        actor: pc.name,
        degree: deg,
        text: `${isReroll ? '[Hero Point Reroll] ' : ''}${approach.skill.toUpperCase()} ${total} vs DC ${approach.dc} (${degreeLabel(deg)}) on "${obs.title}" → ${deltaText}.${
          newlyCleared ? ' Obstacle cleared!' : ''
        }`,
      },
      ...prev,
    ]);

    if (newlyCleared) {
      const nextOpen = scene.obstacles.find((o) => !nextCleared.includes(o.id));
      if (nextOpen) setActiveObstacleId(nextOpen.id);
    }
  };

  const handleSpendHeroPoint = () => {
    if (!pendingReroll) return;
    const pc = party.find((p) => p.id === pendingReroll.pcId);
    if (!pc || (heroPoints[pc.id] ?? 0) <= 0) return;
    setHeroPoints((prev) => ({ ...prev, [pc.id]: Math.max(0, (prev[pc.id] ?? 1) - 1) }));
    const saved = pendingReroll;
    setPendingReroll(null);
    resolveAttempt(
      pc,
      saved.obstacleId,
      {
        id: saved.approachId,
        label: saved.label,
        skill: saved.skill,
        dc: saved.dc,
        flavor: '',
        awarenessDeltaOnCrit: saved.awarenessDeltaOnCrit,
      },
      true,
    );
  };

  const handleEndBeatEarly = () => {
    if (outcome !== 'active') return;
    setActedIds([]);
    setBeat((b) => b + 1);
    setPendingReroll(null);
  };

  const handleFinish = () => {
    // Parent checkpoint transition owns child checkpoint cleanup.
    const mins = Math.max(10, beat * (scene.beatMinutes ?? 10));
    onComplete({
      clean: outcome === 'clean',
      awarenessFinal: awareness,
      infiltrationPointsFinal: infiltrationPoints,
      flagsEarned,
      lootEarned,
      heroPointsByPc: heroPoints,
      minutesElapsed: mins,
    });
  };

  const ipPct = Math.min(100, Math.round((infiltrationPoints / Math.max(1, scene.targetInfiltrationPoints)) * 100));
  const awarePct = Math.min(100, Math.round((awareness / Math.max(1, scene.maxAwareness)) * 100));

  return (
    <div className="rounded-2xl bg-[#161B26] border border-[#D4A24C]/35 overflow-hidden shadow-2xl">
      {/* Header Banner */}
      <div className="relative p-5 border-b border-white/10 bg-gradient-to-r from-[#121722] via-[#182032] to-[#121722]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-[#E5B85C] font-semibold flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" /> PF2e Timed Infiltration Subsystem · Beat {beat}
            </div>
            <h2 className="text-xl font-bold text-[#F3F4F6] mt-0.5">{scene.title}</h2>
            <p className="text-xs text-[#9CA3AF]">{scene.location}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[#11141B] border border-[#62C38E]/35 px-3 py-1.5 text-center min-w-[110px]">
              <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">Infiltration</div>
              <div className="text-sm font-bold font-mono text-[#62C38E]">
                {infiltrationPoints} / {scene.targetInfiltrationPoints} IP
              </div>
              <div className="h-1.5 rounded-full bg-white/10 mt-1 overflow-hidden">
                <div className="h-full bg-[#62C38E] transition-all" style={{ width: `${ipPct}%` }} />
              </div>
            </div>
            <div className="rounded-lg bg-[#11141B] border border-[#EF4444]/40 px-3 py-1.5 text-center min-w-[110px]">
              <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF] flex items-center justify-center gap-1">
                <Eye className="w-3 h-3 text-[#F87171]" /> Awareness
              </div>
              <div className="text-sm font-bold font-mono text-[#FCA5A5]">
                {awareness} / {scene.maxAwareness}
              </div>
              <div className="h-1.5 rounded-full bg-white/10 mt-1 overflow-hidden">
                <div className="h-full bg-[#EF4444] transition-all" style={{ width: `${awarePct}%` }} />
              </div>
            </div>
          </div>
        </div>
        <p className="text-xs text-[#D1D5DB] leading-relaxed mt-3 whitespace-pre-line">{scene.narration}</p>

        {/* Awareness Threshold Chips */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {scene.awarenessThresholds.map((th) => {
            const active = awareness >= th.points;
            return (
              <div
                key={th.points}
                title={th.effectDescription}
                className={`text-[11px] px-2 py-0.5 rounded border ${
                  active
                    ? 'bg-[#991B1B]/35 border-[#EF4444]/60 text-[#FECACA]'
                    : 'bg-[#11141B]/70 border-white/10 text-[#9CA3AF]'
                }`}
              >
                <span className="font-mono font-semibold">AP {th.points}:</span> {th.title}
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* Step 1: Choose Entry Vector */}
        {!vectorId && outcome === 'active' && (
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#E5B85C]">
              Phase 1 · Select Your Infiltration Entry Vector
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {scene.entryVectors.map((vec) => (
                <button
                  key={vec.id}
                  type="button"
                  onClick={() => handlePickVector(vec)}
                  className="rounded-xl bg-[#11141B] hover:bg-[#1B2230] border border-white/15 hover:border-[#D4A24C]/65 p-4 text-left space-y-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F3F4F6]">{vec.label}</span>
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-[#FCA5A5]">
                      +{vec.startingAwareness} AP
                    </span>
                  </div>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">{vec.description}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Active Compound Obstacles */}
        {vectorId && outcome === 'active' && (
          <div className="space-y-4">
            {triggeredThresholds.length > 0 && (
              <div className="rounded-lg bg-[#991B1B]/20 border border-[#EF4444]/40 px-3 py-2 flex items-start gap-2 text-xs text-[#FECACA]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#F87171]" />
                <div>
                  <span className="font-semibold">
                    {triggeredThresholds[triggeredThresholds.length - 1].title}:
                  </span>{' '}
                  {triggeredThresholds[triggeredThresholds.length - 1].effectDescription}
                </div>
              </div>
            )}

            {/* Actor Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 px-3 py-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> Beat {beat} Actor:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPcId('AUTO_BEST')}
                  className={`px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                    isAutoBest
                      ? 'bg-[#D4A24C] text-[#11141B] font-semibold'
                      : 'bg-white/5 text-[#D1D5DB] hover:bg-white/10'
                  }`}
                >
                  Auto-Best Remaining
                </button>
                {party.map((pc) => {
                  const acted = actedIds.includes(pc.id);
                  const active = selectedPcId === pc.id;
                  return (
                    <button
                      key={pc.id}
                      type="button"
                      disabled={acted}
                      onClick={() => setSelectedPcId(pc.id)}
                      className={`px-2 py-1 rounded text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        active
                          ? 'bg-[#D4A24C] text-[#11141B] font-semibold'
                          : 'bg-white/5 text-[#D1D5DB] hover:bg-white/10'
                      }`}
                    >
                      {pc.name.split(' ')[0]} {acted ? '✓' : ''}
                    </button>
                  );
                })}
              </div>
              {actedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleEndBeatEarly}
                  className="text-[11px] text-[#E5B85C] hover:underline cursor-pointer"
                >
                  Advance Beat →
                </button>
              )}
            </div>

            {/* Non-linear Compound Wings / Obstacle Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {scene.obstacles.map((obs) => {
                const prog = obstacleProgress[obs.id] ?? 0;
                const cleared = clearedObstacleIds.includes(obs.id);
                const selected = activeObstacle?.id === obs.id;
                return (
                  <button
                    key={obs.id}
                    type="button"
                    onClick={() => setActiveObstacleId(obs.id)}
                    className={`rounded-lg p-2.5 text-left border transition-colors cursor-pointer ${
                      cleared
                        ? 'bg-[#0F1E18] border-[#62C38E]/50'
                        : selected
                          ? 'bg-[#1C2436] border-[#D4A24C]'
                          : 'bg-[#11141B] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] uppercase tracking-wider text-[#E5B85C] font-semibold">
                        {obs.stageLabel}
                      </span>
                      <span className="text-[10px] font-mono text-[#D1D5DB]">
                        {cleared ? 'CLEARED' : `${prog}/${obs.pointsRequired} IP`}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#F3F4F6] mt-0.5 line-clamp-1">{obs.title}</div>
                  </button>
                );
              })}
            </div>

            {/* Active Obstacle Approaches */}
            {activeObstacle && (
              <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#F3F4F6]">{activeObstacle.title}</div>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">{activeObstacle.description}</p>
                  </div>
                  {clearedObstacleIds.includes(activeObstacle.id) && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#62C38E] font-semibold shrink-0">
                      <CheckCircle2 className="w-4 h-4" /> Cleared
                    </span>
                  )}
                </div>

                {!clearedObstacleIds.includes(activeObstacle.id) && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {activeObstacle.approaches.map((app) => {
                      const actorPool = unactedParty;
                      const chosenPc = isAutoBest
                        ? (bestChallengeActor(actorPool, app.skill) ?? actorPool[0])
                        : (actorPool.find((p) => p.id === selectedPcId) ??
                          bestChallengeActor(actorPool, app.skill) ??
                          actorPool[0]);
                      if (!chosenPc) return null;
                      const mod = challengeModifier(chosenPc,app.skill);
                      return (
                        <button
                          key={app.id}
                          type="button"
                          disabled={unactedParty.length === 0}
                          onClick={() => resolveAttempt(chosenPc, activeObstacle.id, app)}
                          className="rounded-lg bg-[#1A1F2B] hover:bg-[#232A3A] border border-white/10 hover:border-[#D4A24C]/60 p-2.5 text-left space-y-1 transition-colors cursor-pointer disabled:opacity-40"
                        >
                          <div className="text-xs font-semibold text-[#F3F4F6]">{app.label}</div>
                          <div className="text-[11px] text-[#9CA3AF]">{app.flavor}</div>
                          <div className="text-[11px] font-mono text-[#E5B85C] pt-0.5">
                            {chosenPc.name.split(' ')[0]} · {app.skill.toUpperCase()} {formatMod(mod)} vs DC {app.dc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Hero Point Reroll Banner */}
            {pendingReroll && (
              <div className="rounded-lg bg-[#D4A24C]/15 border border-[#D4A24C]/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#FDE68A] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Failed roll on {pendingReroll.skill.toUpperCase()} — spend a Hero Point to reroll and keep Awareness
                  down?
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSpendHeroPoint}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Spend Hero Point
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingReroll(null)}
                    className="text-xs text-[#9CA3AF] hover:text-white cursor-pointer"
                  >
                    Keep Roll
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Outcome Summary */}
        {outcome !== 'active' && (
          <div
            className={`rounded-xl p-4 border space-y-3 ${
              outcome === 'clean'
                ? 'bg-[#0F1E18] border-[#62C38E]/50'
                : 'bg-[#261215] border-[#EF4444]/50'
            }`}
          >
            <div className="flex items-center gap-2">
              {outcome === 'clean' ? (
                <CheckCircle2 className="w-5 h-5 text-[#62C38E]" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-[#F87171]" />
              )}
              <h3 className="text-base font-bold text-[#F3F4F6]">
                {outcome === 'clean' ? 'Clean Infiltration — Outer Watch Bypassed!' : 'Cover Blown — Pier Alarm Raised!'}
              </h3>
            </div>
            <p className="text-xs text-[#D1D5DB] leading-relaxed">
              {outcome === 'clean' ? scene.cleanSummary : scene.blownCoverSummary}
            </p>
            {lootEarned.length > 0 && (
              <div className="text-xs text-[#E5B85C]">
                Recovered During Heist: {lootEarned.map((l) => `${l.name} (${l.gpValue} gp)`).join(', ')}
              </div>
            )}
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-bold cursor-pointer"
            >
              <span>
                {outcome === 'clean' ? 'Slip Straight Into the Inner Compound' : 'Fight Your Way Through the Alarm'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Action Log */}
        {logs.length > 0 && (
          <div className="rounded-lg bg-[#0D1017] border border-white/10 p-3 space-y-1.5 max-h-44 overflow-y-auto">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF] font-semibold">
              Infiltration Operations Log
            </div>
            {logs.map((entry) => (
              <div key={entry.id} className="text-xs text-[#D1D5DB]">
                <span className="font-mono text-[#6B7280] mr-1.5">[Beat {entry.beat}]</span>
                <span className="font-semibold text-[#F3F4F6]">{entry.actor}:</span>{' '}
                <span className={entry.degree ? degreeColorClass(entry.degree) : ''}>{entry.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
