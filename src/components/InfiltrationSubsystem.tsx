import { plainSkillDice, type SkillDiceFor } from '../lib/campaigns/sessionFortune';
import { ReadMore } from './ReadMore';
import {StoryText} from './StoryText';
import {infiltrationMinutes} from '../lib/campaigns/challengeRewards';
import {infiltrationCheckDelta,offerInfiltrationReroll,settleInfiltrationCheck} from '../lib/campaigns/infiltrationProgress';
import {canParticipate} from '../lib/campaigns/challengeChecks';
import {infiltrationApproachCheck,rollInfiltrationApproach} from '../lib/campaigns/infiltrationSkillChecks';
import {readChallengeCheckpoint,saveChallengeCheckpoint} from '../lib/campaigns/challengeCheckpoint';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sheet, TapNotice, revealAfterChoice } from './Sheet';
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
import { CharacterSheet, InfiltrationScene, SkillKey, DegreeOfSuccess } from '../types/pf2e';
import {
  degreeColorClass,
  degreeLabel,
  rollD20,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { CheckLine } from './CheckLine';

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
  skillDice?: SkillDiceFor;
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
  /** Missing on legacy checkpoints, whose original failure was already applied. */
  originalDegree?: 'failure'|'criticalFailure';
  originalTotal?: number;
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
  skillDice = plainSkillDice,
  storageKey,
  onComplete,
}) => {
  const [restored]=useState(()=>readChallengeCheckpoint<PersistedInfilState>(storageKey,v=>Number.isFinite(v.beat)&&Array.isArray(v.actedIds)));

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
  const actionPanel = useRef<HTMLDivElement>(null);
  const [activeObstacleId, setActiveObstacleId] = useState<string>(scene.obstacles[0]?.id ?? '');
  const [selectedPcId, setSelectedPcId] = useState<string>('AUTO_BEST');
  const [pendingReroll, setPendingReroll] = useState<PendingHeroReroll | null>(restored?.pendingReroll??null);

  useEffect(() => {
    saveChallengeCheckpoint<PersistedInfilState>(storageKey,{vectorId,beat,awareness,infiltrationPoints,obstacleProgress,clearedObstacleIds,actedIds,flagsEarned,lootEarned,heroPoints,outcome,logs,pendingReroll,});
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

  useEffect(()=>{if(outcome==='active'&&!party.some(canParticipate)){setPendingReroll(null);setOutcome('blown');}},[outcome,party]);
  const unactedParty=party.filter(p=>canParticipate(p)&&!actedIds.includes(p.id));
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

  const applyAttempt = (pc:CharacterSheet, obstacleId:string, approach:InfiltrationScene['obstacles'][number]['approaches'][number], degree:DegreeOfSuccess, total:number, isReroll:boolean, skill:SkillKey=approach.skill) => {
    const obs=scene.obstacles.find(o=>o.id===obstacleId);
    if(!obs)return false;
    const next=settleInfiltrationCheck(scene,{beat,awareness,infiltrationPoints,obstacleProgress,clearedObstacleIds,actedIds,flagsEarned,lootEarned,outcome},pc.id,party.filter(canParticipate).map(p=>p.id),obstacleId,degree,approach.awarenessDeltaOnCrit);
    if(!next)return false;
    const {ipGain,awareDelta}=infiltrationCheckDelta(degree,approach.awarenessDeltaOnCrit);
    const newlyCleared=next.clearedObstacleIds.length>clearedObstacleIds.length;
    playSfx(degree==='criticalSuccess'?'victory':degree==='success'?'click':'miss');
    setAwareness(next.awareness);setInfiltrationPoints(next.infiltrationPoints);
    setObstacleProgress(next.obstacleProgress);setClearedObstacleIds(next.clearedObstacleIds);
    setFlagsEarned(next.flagsEarned);setLootEarned(next.lootEarned);setOutcome(next.outcome);
    setActedIds(next.actedIds);setBeat(next.beat);setPendingReroll(null);
    const deltaText=ipGain>0?`+${ipGain} IP${awareDelta!==0?` & ${awareDelta} Awareness`:''}`:`+${awareDelta} Awareness`;
    setLogs(prev=>[{id:`inf-log-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,beat,actor:pc.name,degree,text:`${isReroll?'[Hero Point Reroll] ':''}${skill.toUpperCase()} ${total} vs DC ${approach.dc} (${degreeLabel(degree)}) on "${obs.title}" → ${deltaText}.${newlyCleared?' Obstacle cleared!':''}`},...prev]);
    if(newlyCleared){const nextOpen=scene.obstacles.find(o=>!next.clearedObstacleIds.includes(o.id));if(nextOpen)setActiveObstacleId(nextOpen.id);}
    return true;
  };

  const resolveAttempt = (pc:CharacterSheet,obstacleId:string,approach:InfiltrationScene['obstacles'][number]['approaches'][number]) => {
    if(outcome!=='active'||!canParticipate(pc)||actedIds.includes(pc.id)||pendingReroll)return;
    const dice=skillDice(pc.id),check=rollInfiltrationApproach(approach,party,unactedParty.map(p=>p.id),pc.id,dice.roll);
    if(!check)return;
    const {total,degree}=check;
    if(!dice.lucky&&offerInfiltrationReroll(degree,heroPoints[pc.id]??0,false)&&(degree==='failure'||degree==='criticalFailure')){
      setPendingReroll({pcId:pc.id,obstacleId,approachId:approach.id,label:approach.label,skill:check.skill,dc:approach.dc,awarenessDeltaOnCrit:approach.awarenessDeltaOnCrit,originalDegree:degree,originalTotal:total});
      return;
    }
    applyAttempt(pc,obstacleId,approach,degree,total,false,check.skill);
  };

  const pendingApproach=()=>pendingReroll?scene.obstacles.find(o=>o.id===pendingReroll.obstacleId)?.approaches.find(a=>a.id===pendingReroll.approachId):undefined;
  const handleSpendHeroPoint = () => {
    const saved=pendingReroll;
    if(!saved?.originalDegree||outcome!=='active')return;
    const pc=party.find(p=>p.id===saved.pcId),approach=pendingApproach();
    if(!pc||!approach||(heroPoints[pc.id]??0)<=0)return;
    const check=rollInfiltrationApproach(approach,party,unactedParty.map(p=>p.id),pc.id,()=>rollD20());
    if(!check)return;
    if(applyAttempt(pc,saved.obstacleId,approach,check.degree,check.total,true,check.skill)){
      setHeroPoints(prev=>({...prev,[pc.id]:Math.max(0,(prev[pc.id]??0)-1)}));
    }
  };
  const handleKeepRoll=()=>{
    const saved=pendingReroll;
    if(!saved)return;
    // Legacy failure was already applied. Do not invent a baseline or apply twice.
    if(!saved.originalDegree){setPendingReroll(null);return;}
    const pc=party.find(p=>p.id===saved.pcId),approach=pendingApproach();
    if(pc&&approach&&saved.originalTotal!==undefined)applyAttempt(pc,saved.obstacleId,approach,saved.originalDegree,saved.originalTotal,false,saved.skill);
  };
  const handleEndBeatEarly = () => {
    if(outcome!=='active'||pendingReroll)return;
    setActedIds([]);setBeat(b=>b+1);
  };

  const handleFinish = () => {
    const mins=infiltrationMinutes(scene,beat);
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
      <div className="relative p-3 md:p-5 border-b border-white/10 bg-gradient-to-r from-[#121722] via-[#182032] to-[#121722]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-[#E5B85C] font-semibold flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" /> Infiltration · Beat {beat}
            </div>
            <h2 className="max-md:hidden text-xl font-bold text-[#F3F4F6] mt-0.5">{scene.title}</h2>
            <p className="text-xs text-[#9CA3AF]">{scene.location}</p>
          </div>
          <div className="max-md:w-full grid grid-cols-2 gap-2 md:gap-3">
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
        <ReadMore lines={3} className="text-[13px] text-[#D1D5DB] leading-relaxed mt-2 whitespace-pre-line"><StoryText text={scene.narration}/></ReadMore>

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

      <div className="p-3 md:p-5 space-y-3 md:space-y-4">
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
                  <p className="text-xs text-[#9CA3AF] leading-relaxed"><StoryText text={vec.description}/></p>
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
                    onClick={() => { setActiveObstacleId(obs.id); revealAfterChoice(actionPanel); }}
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
              <div ref={actionPanel} className="scroll-mt-14 scroll-mb-16 rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#F3F4F6]">{activeObstacle.title}</div>
                    <p className="text-xs text-[#9CA3AF] mt-0.5"><StoryText text={activeObstacle.description}/></p>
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
                      const check=infiltrationApproachCheck(app,party,unactedParty.map(p=>p.id),isAutoBest?'AUTO_BEST':selectedPcId);
                      const chosenPc=check?.actor;
                      return (
                        <button
                          key={app.id}
                          type="button"
                          disabled={!chosenPc||!!pendingReroll}
                          onClick={() => chosenPc&&resolveAttempt(chosenPc, activeObstacle.id, app)}
                          className="rounded-lg bg-[#1A1F2B] hover:bg-[#232A3A] border border-white/10 hover:border-[#D4A24C]/60 p-2.5 text-left space-y-1 transition-colors cursor-pointer disabled:opacity-40"
                        >
                          <div className="text-xs font-semibold text-[#F3F4F6]">{app.label}</div>
                          <div className="text-[11px] text-[#9CA3AF]"><StoryText text={app.flavor}/></div>
                          <div className="text-[11px] text-[#E5B85C] pt-0.5">
                            {check&&chosenPc?<CheckLine actor={chosenPc.name.split(' ')[0]} label={check.label} modifier={check.modifier} dc={app.dc}/>:'No eligible unacted character'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <TapNotice noticeKey={pendingReroll ? null : logs[0]?.id} tone="plain">
        {logs[0] && <><strong>{logs[0].actor}:</strong> <StoryText text={logs[0].text}/></>}
      </TapNotice>

            {/* Hero Point Reroll Banner */}
            {pendingReroll && (
              <Sheet title="Reroll with a Hero Point?">
              <div className="rounded-lg bg-[#D4A24C]/15 border border-[#D4A24C]/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#FDE68A] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  {pendingReroll.originalDegree ? `Failed ${pendingReroll.skill.toUpperCase()} check — choose whether to spend a Hero Point before its consequences apply.` : 'This older checkpoint already applied the failure. Keep the recorded result to continue.'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSpendHeroPoint}
                    disabled={!pendingReroll.originalDegree}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Spend Hero Point
                  </button>
                  <button
                    type="button"
                    onClick={handleKeepRoll}
                    className="text-xs text-[#9CA3AF] hover:text-white cursor-pointer"
                  >
                    Keep Roll
                  </button>
                </div>
              </div>
              </Sheet>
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
              <StoryText text={outcome === 'clean' ? scene.cleanSummary : scene.blownCoverSummary}/>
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
                <span className={entry.degree ? degreeColorClass(entry.degree) : ''}><StoryText text={entry.text}/></span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
