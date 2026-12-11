import {canParticipate} from '../lib/campaigns/challengeChecks';
import {infiltrationApproachCheck,rollChaseApproach,type ChaseApproach} from '../lib/campaigns/infiltrationSkillChecks';
import {readChallengeCheckpoint,saveChallengeCheckpoint} from '../lib/campaigns/challengeCheckpoint';
import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Flag,
  Footprints,
  HelpCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { CharacterSheet, ChaseScene, DegreeOfSuccess, SkillKey } from '../types/pf2e';
import {
  degreeColorClass,
  degreeLabel,
  formatMod,
  rollD20,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect, useInspect } from './InspectOverlay';

interface ChaseSubsystemProps {
  scene: ChaseScene;
  party: CharacterSheet[];
  storageKey?: string;
  onComplete: (result: { won: boolean; flagEarned: string; summary: string; heroPointsByPc: Record<string, number> }) => void;
}

interface ChaseLogEntry {
  id: string;
  round: number;
  actor: string;
  text: string;
  degree?: DegreeOfSuccess;
  earnedPts?: number;
}

interface PendingChaseReroll {pcId:string;label:string;skill:SkillKey;dc:number;points?:number;approachId?:string;securedAnchor?:boolean}
interface SavedChaseState {
  pendingReroll?:PendingChaseReroll|null;
  round: number;
  obstacleIndex: number;
  chasePoints: number;
  actedIds: string[];
  heroPoints: Record<string, number>;
  outcome: 'active' | 'won' | 'lost';
  logs: ChaseLogEntry[];
}

export const ChaseSubsystem: React.FC<ChaseSubsystemProps> = ({
  scene,
  party,
  storageKey,
  onComplete,
}) => {
  const [saved]=useState(()=>readChallengeCheckpoint<SavedChaseState>(storageKey,v=>Number.isFinite(v.round)&&Number.isFinite(v.obstacleIndex)));

  const [round, setRound] = useState<number>(() => saved?.round ?? 1);
  const [obstacleIndex, setObstacleIndex] = useState<number>(() => saved?.obstacleIndex ?? 0);
  const [chasePoints, setChasePoints] = useState<number>(() => saved?.chasePoints ?? 0);
  const [actedIds, setActedIds] = useState<string[]>(() => saved?.actedIds ?? []);
  const [selectedPcId, setSelectedPcId] = useState<string>('auto');
  const [heroPoints, setHeroPoints] = useState<Record<string, number>>(() => {
    const defaults = Object.fromEntries(party.map((p) => [p.id, Math.max(0, Math.min(3, p.heroPoints ?? 0))]));
    return saved?.heroPoints ? { ...defaults, ...saved.heroPoints } : defaults;
  });
  const [pendingReroll, setPendingReroll] = useState<PendingChaseReroll | null>(()=>saved?.pendingReroll??null);
  const [outcome, setOutcome] = useState<'active' | 'won' | 'lost'>(() => saved?.outcome ?? 'active');
  const [logs, setLogs] = useState<ChaseLogEntry[]>(() => saved?.logs ?? []);
  const [showLogHistory, setShowLogHistory] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const { longPressProps } = useInspect();

  useEffect(() => {
    saveChallengeCheckpoint<SavedChaseState>(storageKey,{round,obstacleIndex,chasePoints,actedIds,heroPoints,outcome,logs,pendingReroll,});
  }, [storageKey, round, obstacleIndex, chasePoints, actedIds, heroPoints, outcome, logs, pendingReroll]);

  useEffect(()=>{if(outcome==='active'&&!party.some(canParticipate)){setPendingReroll(null);setOutcome('lost');}},[outcome,party]);
  const currentObstacle = scene.obstacles[obstacleIndex];
  const isAutoBest = selectedPcId === 'auto';
  const unactedParty = party.filter((p) => canParticipate(p)&&!actedIds.includes(p.id));
  const selectedPc = isAutoBest
    ? unactedParty[0] ?? party[0]
    : party.find((p) => p.id === selectedPcId) ?? unactedParty[0] ?? party[0];
  const canAct = isAutoBest ? unactedParty.length > 0 : Boolean(selectedPc && canParticipate(selectedPc) && !actedIds.includes(selectedPc.id));
  const latestLog = logs[0] ?? null;

  const approachCheck=(approach:ChaseApproach)=>infiltrationApproachCheck(approach,party,unactedParty.map(p=>p.id),isAutoBest?'AUTO_BEST':selectedPcId);

  const advanceChaseState = (actorId: string, earnedPoints: number) => {
    const newPts = Math.max(0, chasePoints + earnedPoints);
    const req = currentObstacle?.chasePointsRequired ?? 4;
    let nextObs = obstacleIndex;
    let carryPts = newPts;

    if (newPts >= req) {
      nextObs = obstacleIndex + 1;
      carryPts = 0;
      if (nextObs >= scene.obstacles.length) {
        setObstacleIndex(nextObs);
        setChasePoints(0);
        setOutcome('won');
        playSfx('victory');
        return;
      }
    }

    setObstacleIndex(nextObs);
    setChasePoints(carryPts);

    const nextActed = actedIds.includes(actorId) ? actedIds : [...actedIds, actorId];
    if (party.filter(canParticipate).every(p=>nextActed.includes(p.id))) {
      if (round >= scene.maxRounds) {
        setOutcome('lost');
      } else {
        setRound((r) => r + 1);
        setActedIds([]);
        setSelectedPcId('auto');
      }
    } else {
      setActedIds(nextActed);
      if (!isAutoBest) {
        setSelectedPcId('auto');
      }
    }
  };

  const handleAttempt = (
    pc: CharacterSheet,
    approach: ChaseApproach,
    isReroll = false
  ) => {
    if (outcome !== 'active' || !canParticipate(pc)) return;
    if (!isReroll && (actedIds.includes(pc.id) || pendingReroll)) return;

    if(isReroll&&(!pendingReroll||pendingReroll.pcId!==pc.id||pendingReroll.approachId&&pendingReroll.approachId!==approach.id||(heroPoints[pc.id]??0)<=0))return;
    const check=rollChaseApproach(approach,party,unactedParty.map(p=>p.id),pc.id,()=>rollD20(),isReroll&&pendingReroll?.securedAnchor===true);
    if(!check)return;
    const {degree:deg}=check;
    if(isReroll)setHeroPoints(prev=>({...prev,[pc.id]:Math.max(0,(prev[pc.id]??0)-1)}));
      const pts = deg === 'criticalSuccess' ? 2 : deg === 'success' ? 1 : deg === 'criticalFailure' ? -1 : 0;

    playSfx(pts > 0 ? (deg === 'criticalSuccess' ? 'crit' : 'hit') : 'miss');

    setLogs((prev) => [
      {
        id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        round,
        actor: pc.name,
        text: check.kind==='anchor-failure'?`${approach.label}: ${check.narrative} (${pts} CP).`:`${isReroll ? '[Hero Point] ' : ''}${approach.label} (${check.skillLabel} ${check.total} vs DC ${approach.dc}) → ${degreeLabel(deg)} (${pts >= 0 ? `+${pts}` : pts} CP).`,
        degree: deg,
        earnedPts: pts,
      },
      ...prev,
    ]);

    if (!isReroll && check.kind==='skill' && pts <= 0 && (heroPoints[pc.id] ?? 0) > 0) {
      setPendingReroll({ pcId: pc.id, label: approach.label, skill: check.skill, dc: approach.dc, points:pts,approachId:approach.id,securedAnchor:check.securedAnchor });
    } else {
      setPendingReroll(null);
      advanceChaseState(pc.id, pts);
    }
  };

  const handleUseHeroPoint = () => {
    if (!pendingReroll) return;
    const pc = party.find((p) => p.id === pendingReroll.pcId);
    if (!pc||(heroPoints[pc.id]??0)<=0) return;
    const data = pendingReroll;
    const approach=currentObstacle?.approaches.find(a=>data.approachId?a.id===data.approachId:a.label===data.label&&a.skill===data.skill&&a.dc===data.dc);
    if(approach)handleAttempt(pc,approach,true);
  };

  const handleKeepFailure = () => {
    if (!pendingReroll) return;
    const id = pendingReroll.pcId;
    setPendingReroll(null);
    advanceChaseState(id, pendingReroll.points??0);
  };

  const handleCompleteChase = () => {
    onComplete({
      won: outcome === 'won',
      flagEarned: outcome === 'won' ? scene.winFlag : scene.loseFlag,
      summary: outcome === 'won' ? scene.winSummary : scene.loseSummary,
      heroPointsByPc: heroPoints,
    });
  };

  const clearedCount = outcome === 'won' ? scene.obstacles.length : Math.min(obstacleIndex, scene.obstacles.length);

  return (
    <div className="space-y-2.5">
      {/* Header + Collapsible Rules */}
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
                  R{Math.min(round, scene.maxRounds)}/{scene.maxRounds}
                </div>
                <div className="text-[10px] text-[#E5B85C]">
                  {outcome === 'active'
                    ? `${unactedParty.length}/${party.length} Ready`
                    : outcome === 'won'
                    ? 'Caught'
                    : 'Expired'}
                </div>
              </div>
            </div>
          </div>
        )}
        <div className="px-3 py-2 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs sm:text-sm text-[#D1D5DB] leading-snug">{scene.narration}</p>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono tabular-nums text-[11px] text-[#E5B85C] bg-[#11141B] border border-white/10 px-2 py-0.5 rounded">
                {clearedCount}/{scene.obstacles.length}
              </span>
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                aria-label="How Chases Work"
                title="How Chases Work"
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
              <span>Each agent attempts 1 obstacle approach per round</span>
              <span>
                <strong className="text-[#62C38E]">Success = +1 CP</strong> · <strong className="text-[#E5B85C]">Crit = +2 CP</strong>
              </span>
              <span>
                Clear all {scene.obstacles.length} obstacles before Round {scene.maxRounds} ends
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Compact Single-Row Obstacle Stepper Track (Always 3-up to eliminate vertical stacking) */}
      <div
        className="grid gap-1.5 sm:gap-2"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, scene.obstacles.length)}, minmax(0, 1fr))` }}
      >
        {scene.obstacles.map((obs, idx) => {
          const cleared = idx < obstacleIndex || outcome === 'won';
          const current = idx === obstacleIndex && outcome === 'active';
          const req = obs.chasePointsRequired;
          const filled = cleared ? req : current ? Math.min(chasePoints, req) : 0;

          return (
            <div
              key={obs.id}
              {...longPressProps(() => ({
                title: `Stage ${idx + 1}: ${obs.title}`,
                subtitle: cleared ? 'Obstacle Cleared' : current ? 'Active Obstacle' : 'Upcoming Obstacle',
                badge: cleared ? 'Done' : `${filled}/${req} CP`,
                accent: cleared ? 'green' : current ? 'gold' : 'blue',
                stats: [
                  { label: 'Progress', value: `${filled} / ${req} CP` },
                  { label: 'Approaches', value: `${obs.approaches.length}` },
                ],
                sections: [
                  { heading: 'Obstacle Description', body: obs.description },
                  {
                    heading: 'Available Approaches',
                    body: obs.approaches
                      .map((a) => `• ${a.label} (${a.skill} DC ${a.dc})`)
                      .join('\n'),
                  },
                ],
              }))}
              className={`rounded-lg sm:rounded-xl p-2 sm:p-2.5 border text-xs space-y-1.5 cursor-default ${
                cleared
                  ? 'bg-[#62C38E]/10 border-[#62C38E]/40 text-[#62C38E]'
                  : current
                  ? 'bg-[#1F2636] border-[#D4A24C] text-[#F3F4F6]'
                  : 'bg-[#1A1F2B] border-white/10 text-[#6B7280]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold truncate text-[11px] sm:text-xs">
                  {idx + 1}. {obs.title}
                </span>
                <span className="font-mono tabular-nums text-[10px] sm:text-[11px] shrink-0">
                  {cleared ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#62C38E]" />
                  ) : current ? (
                    <span className="text-[#E5B85C]">
                      {chasePoints}/{req}
                    </span>
                  ) : (
                    <span>0/{req}</span>
                  )}
                </span>
              </div>
              <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${req}, minmax(0, 1fr))` }}>
                {Array.from({ length: req }).map((_, segIdx) => (
                  <div
                    key={segIdx}
                    className={`h-1.5 rounded-sm transition-colors ${
                      segIdx < filled ? (cleared ? 'bg-[#62C38E]' : 'bg-[#D4A24C]') : 'bg-white/10'
                    }`}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Latest Attempt Feedback Banner */}
      {latestLog && (
        <div
          className={`rounded-lg px-3 py-2 border text-xs leading-relaxed flex items-start justify-between gap-2 ${
            (latestLog.earnedPts ?? 0) > 0
              ? 'bg-[#62C38E]/10 border-[#62C38E]/35 text-[#D1D5DB]'
              : 'bg-[#1A1F2B] border-white/15 text-[#B4BAC6]'
          }`}
        >
          <div>
            <span className="font-mono text-[11px] text-[#9CA3AF] mr-1.5">Latest · R{latestLog.round}</span>
            <strong className="text-[#F3F4F6]">{latestLog.actor}:</strong>{' '}
            <span className={latestLog.degree ? degreeColorClass(latestLog.degree) : ''}>{latestLog.text}</span>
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
          <span className="text-xs md:text-sm text-[#F3F4F6]">
            <strong className="text-[#E5B85C]">Hero Point Available:</strong> Spend 1 Hero Point for{' '}
            <strong>{party.find((p) => p.id === pendingReroll.pcId)?.name ?? 'Agent'}</strong> to reroll{' '}
            {pendingReroll.label}?
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleUseHeroPoint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Spend Hero Point</span>
            </button>
            <button
              type="button"
              onClick={handleKeepFailure}
              className="px-3 py-1.5 min-h-[36px] rounded-md bg-white/10 hover:bg-white/15 text-xs text-[#F3F4F6] cursor-pointer"
            >
              Keep Result
            </button>
          </div>
        </div>
      )}

      {/* Active Obstacle & Approaches */}
      {outcome === 'active' && currentObstacle && !pendingReroll && (
        <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-white/10">
            <div className="space-y-0.5">
              <div className="text-xs text-[#E5B85C] flex items-center gap-1.5 font-semibold uppercase tracking-wider">
                <Footprints className="w-3.5 h-3.5" />
                <span>
                  Active Obstacle {currentObstacle.stageNumber} of {scene.obstacles.length} · {currentObstacle.title}
                </span>
              </div>
              <p className="text-xs md:text-sm text-[#D1D5DB]">{currentObstacle.description}</p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-mono font-bold tabular-nums text-[#E5B85C]">
                {chasePoints} / {currentObstacle.chasePointsRequired} CP
              </div>
              <div className="text-[11px] text-[#9CA3AF]">
                Need {Math.max(0, currentObstacle.chasePointsRequired - chasePoints)} more to clear
              </div>
            </div>
          </div>

          {/* Single-Row Agent Selector */}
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
                    body: 'Automatically chooses the remaining unacted party member with the highest bonus for the chosen chase approach.',
                  },
                ],
              }))}
              onClick={() => setSelectedPcId('auto')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                isAutoBest
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'bg-[#11141B] text-[#F3F4F6] border border-white/10'
              }`}
              title="Automatically pick the unacted party member with the highest bonus for each approach"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Auto</span>
            </button>
            {party.map((pc) => {
              const done = actedIds.includes(pc.id);
              const active = !isAutoBest && selectedPc?.id === pc.id;
              return (
                <button
                  key={pc.id}
                  type="button"
                  disabled={done}
                  {...longPressProps(() => buildCharacterInspect(pc))}
                  onClick={() => setSelectedPcId(pc.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[32px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 ${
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {currentObstacle.approaches.map((ap) => {
                const check=approachCheck(ap),actor=check?.actor;
                if(!check||!actor)return <div key={ap.id} className="rounded-lg border border-white/10 p-2 text-xs opacity-60">{ap.label} · No eligible character</div>;
                return (
                  <button
                    key={ap.id}
                    type="button"
                    {...longPressProps(() => ({
                      title: ap.label,
                      subtitle: `Chase Approach · ${currentObstacle.title}`,
                      badge: `${formatMod(check.modifier)} vs DC ${ap.dc}`,
                      accent: 'gold',
                      stats: [
                        { label: 'Agent', value: actor.name },
                        { label: 'Skill', value: `${check.label} ${formatMod(check.modifier)}` },
                        { label: 'Target DC', value: `${ap.dc}` },
                      ],
                      sections: [
                        { heading: 'Maneuver', body: ap.flavor },
                        ...(ap.ropeClimb?[{heading:'Equipment',body:ap.ropeClimb.anchor.kind==='thrown-hook'?'Accessible rope and grappling hook. Secret anchor attack before the public Athletics check.':'Accessible rope; fixed anchor on the map.'}]:[]),
                        {
                          heading: 'PF2e Chase Points',
                          body: 'Critical Success: +2 CP · Success: +1 CP · Failure: 0 CP · Critical Failure: −1 CP (failures can use a Hero Point reroll).',
                        },
                      ],
                    }))}
                    onClick={() => handleAttempt(actor, ap)}
                    className="text-left p-2.5 sm:p-3 min-h-[62px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-white/10 hover:border-[#D4A24C]/55 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-[#F3F4F6]">{ap.label}</div>
                      <p className="text-[11px] text-[#9CA3AF] leading-snug">{ap.flavor}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5 text-[11px] font-mono tabular-nums">
                      <span className="text-[#9CA3AF] capitalize">
                        {check.label} DC {ap.dc}
                      </span>
                      <span className="text-[#E5B85C] font-semibold">
                        {isAutoBest ? `${actor.name} · ` : ''}
                        {formatMod(check.modifier)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Outcome Card */}
      {outcome !== 'active' && (
        <div className="rounded-xl bg-[#1F2636] border border-[#D4A24C]/55 p-4 space-y-2.5">
          <div className="flex items-center gap-2 font-display text-base font-bold text-[#F3F4F6]">
            <Flag className="w-4 h-4 text-[#E5B85C]" />
            <span>{outcome === 'won' ? `${scene.quarryName} Intercepted!` : `${scene.quarryName} Escaped`}</span>
          </div>
          <p className="text-xs md:text-sm text-[#D1D5DB] leading-relaxed">
            {outcome === 'won' ? scene.winSummary : scene.loseSummary}
          </p>
          <button
            type="button"
            onClick={handleCompleteChase}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold cursor-pointer"
          >
            <span>Continue Expedition</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Expandable Chase Log */}
      {showLogHistory && logs.length > 0 && (
        <div className="rounded-xl bg-[#11141B] border border-white/10 p-3 space-y-1 max-h-40 overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className={`text-xs ${l.degree ? degreeColorClass(l.degree) : 'text-[#B4BAC6]'}`}>
              <span className="font-mono text-[#9CA3AF]">R{l.round} ·</span>{' '}
              <strong className="text-[#F3F4F6]">{l.actor}:</strong> {l.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
