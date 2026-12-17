/**
 * Fightin' 'Round the World — Generalized Match Settlement, Bilateral Format Scoring,
 * and Venue Arena Twist Engine.
 *
 * Strictly isolated from Starstone campaign files. Reuses the existing
 * CombatCompletionPayload shape from encounterSettlement.ts and pure scoring
 * primitives from objectiveScoring.mjs / seasonBracketAndTwists.mjs.
 */
import dramaData from '../../../data/campaigns/fightin-round-the-world/season-bracket-drama-twists.json';
import formatRulesRaw from '../../../data/campaigns/fightin-round-the-world/format-rules.json';
import type { CombatCompletionPayload } from '../../rules/integration/encounterSettlement';
import {
  closeRelicRound,
  createRelicScore,
  createTerritoryScore,
  recordSecuredRelic,
  scoreTerritoryRound,
} from './objectiveScoring.mjs';
import { getVenueArenaTwist } from './seasonBracketAndTwists.mjs';

export type TournamentMatchOutcomeKind =
  | 'win'
  | 'loss'
  | 'draw'
  | 'withdrawal'
  | 'double-withdrawal';

export type TournamentFormatId =
  | 'elimination'
  | 'capture-flag'
  | 'territory'
  | 'relic-scramble'
  | 'escort'
  | 'siege'
  | 'monster-hunt'
  | 'survival'
  | 'gauntlet'
  | 'relay-duels'
  | 'three-way'
  | 'hazard-course';

export interface FormatRuleContract {
  readonly id: TournamentFormatId;
  readonly objective: string;
  readonly procedure: string;
  readonly roundLimit: string;
  readonly maxRounds: number;
  readonly tie: string;
  readonly eligibility: string;
}

export interface VenueTwistSnapshot {
  readonly regionId: string;
  readonly twistName: string;
  readonly round: number;
  readonly shiftActive: boolean;
  readonly pf2eTerrainRule: string;
  readonly tacticalCue: string;
}

export interface TournamentMatchSettlementReceipt {
  readonly schemaVersion: 1;
  readonly receiptId: string;
  readonly regionId: string;
  readonly matchId: string;
  readonly format: TournamentFormatId;
  readonly rivalTeamId: string | null;
  readonly outcome: TournamentMatchOutcomeKind;
  readonly reason:
    | 'elimination'
    | 'objective-score'
    | 'relic-majority'
    | 'flag-capture'
    | 'escort-delivery'
    | 'siege-breach'
    | 'checkpoint-clear'
    | 'series-points'
    | 'waves-cleared'
    | 'round-limit'
    | 'tactical-withdrawal'
    | 'double-withdrawal'
    | 'referee-medical-stop';
  readonly rounds: number;
  readonly differential: number;
  readonly playerScore: number;
  readonly opponentScore: number;
  readonly closeMatch: boolean;
  readonly nonlethalRingRule: boolean;
  readonly survivingHp: Readonly<Record<string, number>>;
  readonly adjudicationNotes: readonly string[];
  readonly summary: string;
  readonly settledAtIso: string;
}

/**
 * Bilateral objective scoreboard state covering all 12 tournament formats.
 * Territory and Relic Scramble delegate directly to objectiveScoring.mjs;
 * the remaining formats use deterministic integer-exact bilateral projections.
 */
export interface BilateralMatchTracker {
  readonly schemaVersion: 1;
  readonly format: TournamentFormatId;
  readonly round: number;
  readonly maxRounds: number;
  readonly suddenDeathRounds: number;
  readonly playerTeamId: string;
  readonly opponentTeamId: string;
  readonly thirdTeamId?: string;
  readonly playerScore: number;
  readonly opponentScore: number;
  readonly thirdScore: number;
  readonly targetScore: number;
  readonly playerObjectHp?: number;
  readonly playerObjectMaxHp?: number;
  readonly opponentObjectHp?: number;
  readonly opponentObjectMaxHp?: number;
  readonly territoryState?: ReturnType<typeof createTerritoryScore>;
  readonly relicState?: ReturnType<typeof createRelicScore>;
  readonly appliedEventIds: readonly string[];
  readonly outcome: { type: 'win' | 'loss' | 'draw'; reason: TournamentMatchSettlementReceipt['reason'] } | null;
}

const FORMAT_MAP: ReadonlyMap<TournamentFormatId, FormatRuleContract> = new Map(
  formatRulesRaw.formats.map((f) => {
    const firstInt = parseInt(String(f.roundLimit).replace(/[^\d]/g, ' ').trim().split(/\s+/)[0] || '10', 10);
    return [
      f.id as TournamentFormatId,
      {
        id: f.id as TournamentFormatId,
        objective: f.objective,
        procedure: f.procedure,
        roundLimit: f.roundLimit,
        maxRounds: Number.isFinite(firstInt) && firstInt > 0 ? firstInt : 10,
        tie: f.tie,
        eligibility: f.eligibility,
      },
    ];
  }),
);

export function getFormatRuleContract(format: string): FormatRuleContract {
  return (
    FORMAT_MAP.get(format as TournamentFormatId) ??
    FORMAT_MAP.get('elimination')!
  );
}

export function evaluateVenueArenaTwist(regionId: string, roundNumber: number): VenueTwistSnapshot | null {
  const res = getVenueArenaTwist(regionId, roundNumber, dramaData);
  if (!res.ok || res.round === undefined || res.shiftActive === undefined) return null;
  return {
    regionId: res.regionId,
    twistName: res.twistName,
    round: res.round,
    shiftActive: res.shiftActive,
    pf2eTerrainRule: res.pf2eTerrainRule,
    tacticalCue: res.tacticalCue,
  };
}

export function createBilateralMatchTracker(input: {
  format: TournamentFormatId;
  playerTeamId?: string;
  opponentTeamId?: string;
  thirdTeamId?: string;
  zoneIds?: readonly string[];
  relicIds?: readonly string[];
  siegeObjectHp?: number;
}): BilateralMatchTracker {
  const playerTeamId = input.playerTeamId ?? 'player';
  const opponentTeamId = input.opponentTeamId ?? 'opponent';
  const contract = getFormatRuleContract(input.format);
  const base: BilateralMatchTracker = {
    schemaVersion: 1,
    format: input.format,
    round: 1,
    maxRounds: contract.maxRounds,
    suddenDeathRounds: input.format === 'territory' || input.format === 'three-way' ? 2 : 0,
    playerTeamId,
    opponentTeamId,
    thirdTeamId: input.format === 'three-way' ? (input.thirdTeamId ?? 'third-faction') : undefined,
    playerScore: 0,
    opponentScore: 0,
    thirdScore: 0,
    targetScore:
      input.format === 'territory' || input.format === 'three-way'
        ? 7
        : input.format === 'relic-scramble' || input.format === 'hazard-course' || input.format === 'survival'
          ? 3
          : input.format === 'relay-duels'
            ? 5
            : input.format === 'gauntlet'
              ? 2
              : 1,
    appliedEventIds: [],
    outcome: null,
  };

  if (input.format === 'territory') {
    const zoneIds = input.zoneIds?.length ? [...input.zoneIds] : ['zone-north', 'zone-center', 'zone-south'];
    return {
      ...base,
      territoryState: createTerritoryScore({
        teamIds: [playerTeamId, opponentTeamId],
        zoneIds,
        scoreTarget: 7,
        roundLimit: 8,
        suddenDeathRounds: 2,
      }),
    };
  }

  if (input.format === 'relic-scramble') {
    const relicIds = input.relicIds?.length
      ? [...input.relicIds]
      : ['relic-1', 'relic-2', 'relic-3', 'relic-4', 'relic-5'];
    return {
      ...base,
      relicState: createRelicScore({
        teamIds: [playerTeamId, opponentTeamId],
        relicIds,
        roundLimit: 8,
      }),
    };
  }

  if (input.format === 'siege') {
    const maxHp = Math.max(10, input.siegeObjectHp ?? 80);
    return {
      ...base,
      playerObjectHp: maxHp,
      playerObjectMaxHp: maxHp,
      opponentObjectHp: maxHp,
      opponentObjectMaxHp: maxHp,
    };
  }

  return base;
}

/**
 * Records a Territory round snapshot through objectiveScoring.mjs.
 */
export function applyTerritoryRoundSnapshot(
  tracker: BilateralMatchTracker,
  round: number,
  zones: Array<{ zoneId: string; eligibleTeamIds: string[] }>,
): BilateralMatchTracker {
  if (tracker.format !== 'territory' || !tracker.territoryState) {
    throw new Error('Tracker is not configured for territory scoring');
  }
  const nextTerritory = scoreTerritoryRound(tracker.territoryState, { round, zones });
  const outcome = nextTerritory.outcome
    ? nextTerritory.outcome.type === 'draw'
      ? { type: 'draw' as const, reason: 'round-limit' as const }
      : {
          type: nextTerritory.outcome.teamId === tracker.playerTeamId ? ('win' as const) : ('loss' as const),
          reason: 'objective-score' as const,
        }
    : null;
  return {
    ...tracker,
    round: outcome ? round : round + 1,
    playerScore: nextTerritory.scores[0],
    opponentScore: nextTerritory.scores[1],
    territoryState: nextTerritory,
    outcome,
  };
}

/**
 * Records a Relic Scramble deposit receipt through objectiveScoring.mjs.
 */
export function applyRelicDepositReceipt(
  tracker: BilateralMatchTracker,
  input: { receiptId: string; relicId: string; teamId: string; round: number },
): BilateralMatchTracker {
  if (tracker.format !== 'relic-scramble' || !tracker.relicState) {
    throw new Error('Tracker is not configured for relic-scramble scoring');
  }
  const nextRelic = recordSecuredRelic(tracker.relicState, input);
  const playerScore = nextRelic.deposits.filter((d: { teamId: string }) => d.teamId === tracker.playerTeamId).length;
  const opponentScore = nextRelic.deposits.filter((d: { teamId: string }) => d.teamId === tracker.opponentTeamId).length;
  const outcome = nextRelic.outcome
    ? {
        type: nextRelic.outcome.teamId === tracker.playerTeamId ? ('win' as const) : ('loss' as const),
        reason: 'relic-majority' as const,
      }
    : null;
  return {
    ...tracker,
    playerScore,
    opponentScore,
    relicState: nextRelic,
    outcome,
  };
}

/**
 * Advances the round boundary for any format (enforces round limits, sudden-death ties,
 * and integer cross-multiplication HP comparison for Siege).
 */
export function advanceBilateralRound(tracker: BilateralMatchTracker): BilateralMatchTracker {
  if (tracker.outcome) return tracker;

  if (tracker.format === 'relic-scramble' && tracker.relicState) {
    const nextRelic = closeRelicRound(tracker.relicState, tracker.round);
    const outcome = nextRelic.outcome
      ? nextRelic.outcome.type === 'draw'
        ? { type: 'draw' as const, reason: 'round-limit' as const }
        : {
            type: nextRelic.outcome.teamId === tracker.playerTeamId ? ('win' as const) : ('loss' as const),
            reason: 'objective-score' as const,
          }
      : null;
    return {
      ...tracker,
      round: outcome ? tracker.round : tracker.round + 1,
      relicState: nextRelic,
      outcome,
    };
  }

  const reachedLimit = tracker.round >= tracker.maxRounds;
  const reachedSuddenDeathCap = tracker.round >= tracker.maxRounds + tracker.suddenDeathRounds;

  if (tracker.format === 'siege' && reachedLimit) {
    // Exact integer cross-multiplication of remaining HP fraction (per format-rules.json)
    const pHp = tracker.playerObjectHp ?? 0;
    const pMax = tracker.playerObjectMaxHp ?? 1;
    const oHp = tracker.opponentObjectHp ?? 0;
    const oMax = tracker.opponentObjectMaxHp ?? 1;
    const lhs = pHp * oMax;
    const rhs = oHp * pMax;
    const outcome =
      lhs === rhs
        ? { type: 'draw' as const, reason: 'round-limit' as const }
        : { type: lhs > rhs ? ('win' as const) : ('loss' as const), reason: 'siege-breach' as const };
    return { ...tracker, outcome };
  }

  if (reachedLimit) {
    if (tracker.format === 'three-way') {
      const top = Math.max(tracker.playerScore, tracker.opponentScore, tracker.thirdScore);
      const leaders = [
        tracker.playerScore === top ? 'player' : null,
        tracker.opponentScore === top ? 'opponent' : null,
        tracker.thirdScore === top ? 'third' : null,
      ].filter(Boolean);
      if (leaders.length === 1) {
        return {
          ...tracker,
          outcome: {
            type: leaders[0] === 'player' ? 'win' : 'loss',
            reason: 'objective-score',
          },
        };
      }
      if (reachedSuddenDeathCap) {
        return { ...tracker, outcome: { type: 'draw', reason: 'round-limit' } };
      }
      return { ...tracker, round: tracker.round + 1 };
    }

    if (tracker.playerScore !== tracker.opponentScore) {
      return {
        ...tracker,
        outcome: {
          type: tracker.playerScore > tracker.opponentScore ? 'win' : 'loss',
          reason: 'objective-score',
        },
      };
    }
    if (reachedSuddenDeathCap) {
      return { ...tracker, outcome: { type: 'draw', reason: 'round-limit' } };
    }
  }

  return { ...tracker, round: tracker.round + 1 };
}

/**
 * Records an idempotent bilateral scoring event for Capture-the-Flag, Escort, Siege damage,
 * Hazard Course checkpoints, Relay Duels (integer doubled units), Survival waves, Gauntlet stages,
 * or Three-Way zone points.
 */
export function recordBilateralScoreEvent(
  tracker: BilateralMatchTracker,
  input: {
    eventId: string;
    side: 'player' | 'opponent' | 'third';
    delta?: number;
    siegeDamage?: number;
  },
): BilateralMatchTracker {
  if (tracker.appliedEventIds.includes(input.eventId)) return tracker;
  if (tracker.outcome) return tracker;

  const appliedEventIds = [...tracker.appliedEventIds, input.eventId];

  if (tracker.format === 'siege') {
    const dmg = Math.max(0, Math.round(input.siegeDamage ?? input.delta ?? 0));
    const nextOppHp = input.side === 'player' ? Math.max(0, (tracker.opponentObjectHp ?? 80) - dmg) : (tracker.opponentObjectHp ?? 80);
    const nextPlayerHp = input.side === 'opponent' ? Math.max(0, (tracker.playerObjectHp ?? 80) - dmg) : (tracker.playerObjectHp ?? 80);
    let outcome: BilateralMatchTracker['outcome'] = null;
    if (nextOppHp === 0 && nextPlayerHp === 0) {
      outcome = { type: 'draw', reason: 'siege-breach' };
    } else if (nextOppHp === 0) {
      outcome = { type: 'win', reason: 'siege-breach' };
    } else if (nextPlayerHp === 0) {
      outcome = { type: 'loss', reason: 'siege-breach' };
    }
    return {
      ...tracker,
      playerObjectHp: nextPlayerHp,
      opponentObjectHp: nextOppHp,
      playerScore: (tracker.opponentObjectMaxHp ?? 80) - nextOppHp,
      opponentScore: (tracker.playerObjectMaxHp ?? 80) - nextPlayerHp,
      appliedEventIds,
      outcome,
    };
  }

  const step = Math.max(1, Math.round(input.delta ?? 1));
  const playerScore = tracker.playerScore + (input.side === 'player' ? step : 0);
  const opponentScore = tracker.opponentScore + (input.side === 'opponent' ? step : 0);
  const thirdScore = tracker.thirdScore + (input.side === 'third' ? step : 0);

  const reasonByFormat: Record<TournamentFormatId, TournamentMatchSettlementReceipt['reason']> = {
    elimination: 'elimination',
    'capture-flag': 'flag-capture',
    territory: 'objective-score',
    'relic-scramble': 'relic-majority',
    escort: 'escort-delivery',
    siege: 'siege-breach',
    'monster-hunt': 'elimination',
    survival: 'waves-cleared',
    gauntlet: 'waves-cleared',
    'relay-duels': 'series-points',
    'three-way': 'objective-score',
    'hazard-course': 'checkpoint-clear',
  };

  let outcome: BilateralMatchTracker['outcome'] = null;
  if (tracker.format === 'three-way') {
    const top = Math.max(playerScore, opponentScore, thirdScore);
    if (top >= tracker.targetScore) {
      const leaders = [
        playerScore === top ? 'player' : null,
        opponentScore === top ? 'opponent' : null,
        thirdScore === top ? 'third' : null,
      ].filter(Boolean);
      if (leaders.length === 1) {
        outcome = { type: leaders[0] === 'player' ? 'win' : 'loss', reason: 'objective-score' };
      }
    }
  } else if (playerScore >= tracker.targetScore && playerScore > opponentScore) {
    outcome = { type: 'win', reason: reasonByFormat[tracker.format] };
  } else if (opponentScore >= tracker.targetScore && opponentScore > playerScore) {
    outcome = { type: 'loss', reason: reasonByFormat[tracker.format] };
  }

  return {
    ...tracker,
    playerScore,
    opponentScore,
    thirdScore,
    appliedEventIds,
    outcome,
  };
}

function clampDifferential(raw: number, outcome: TournamentMatchOutcomeKind): number {
  if (outcome === 'draw' || outcome === 'withdrawal' || outcome === 'double-withdrawal') return 0;
  const bounded = Math.max(-3, Math.min(3, Math.round(raw)));
  if (outcome === 'win') return Math.max(1, Math.abs(bounded));
  return -Math.max(1, Math.abs(bounded));
}

/**
 * Converts a live TacticalCombatBoard completion payload OR an explicit referee outcome
 * (draw, tactical withdrawal, double withdrawal, objective win/loss) into an authoritative
 * TournamentMatchSettlementReceipt with defeat continuation and capped differential.
 */
export function settleTournamentMatch(input: {
  receiptId: string;
  regionId: string;
  matchId: string;
  format: TournamentFormatId;
  rivalTeamId: string | null;
  tracker?: BilateralMatchTracker | null;
  combatPayload?: CombatCompletionPayload | null;
  explicitOutcome?: {
    outcome: TournamentMatchOutcomeKind;
    reason?: TournamentMatchSettlementReceipt['reason'];
    rounds?: number;
    survivingHp?: Record<string, number>;
    note?: string;
  };
  nonlethalRingRule?: boolean;
  settledAtIso?: string;
}): TournamentMatchSettlementReceipt {
  const tracker = input.tracker ?? null;
  const payload = input.combatPayload ?? null;
  const nonlethalRingRule = input.nonlethalRingRule ?? true;

  let outcome: TournamentMatchOutcomeKind;
  let reason: TournamentMatchSettlementReceipt['reason'];
  let rounds: number;
  let survivingHp: Record<string, number>;
  let notes: string[] = [];

  if (input.explicitOutcome) {
    outcome = input.explicitOutcome.outcome;
    reason =
      input.explicitOutcome.reason ??
      (outcome === 'withdrawal'
        ? 'tactical-withdrawal'
        : outcome === 'double-withdrawal'
          ? 'double-withdrawal'
          : outcome === 'draw'
            ? 'round-limit'
            : 'elimination');
    rounds = Math.max(1, input.explicitOutcome.rounds ?? tracker?.round ?? payload?.rounds ?? 1);
    survivingHp = { ...(input.explicitOutcome.survivingHp ?? payload?.survivingHp ?? {}) };
    if (input.explicitOutcome.note) notes.push(input.explicitOutcome.note);
  } else if (tracker?.outcome) {
    outcome = tracker.outcome.type;
    reason = tracker.outcome.reason;
    rounds = Math.max(1, payload?.rounds ?? tracker.round);
    survivingHp = { ...(payload?.survivingHp ?? {}) };
  } else if (payload) {
    outcome = payload.victory ? 'win' : 'loss';
    reason = 'elimination';
    rounds = Math.max(1, payload.rounds);
    survivingHp = { ...payload.survivingHp };
    notes = [...payload.adjudicationNotes];
  } else {
    outcome = 'draw';
    reason = 'referee-medical-stop';
    rounds = Math.max(1, tracker?.round ?? 1);
    survivingHp = {};
  }

  const playerScore = tracker?.playerScore ?? (outcome === 'win' ? 1 : 0);
  const opponentScore = tracker?.opponentScore ?? (outcome === 'loss' ? 1 : 0);
  const rawDiff =
    tracker && playerScore !== opponentScore
      ? playerScore - opponentScore
      : outcome === 'win'
        ? 1
        : outcome === 'loss'
          ? -1
          : 0;
  const differential = clampDifferential(rawDiff, outcome);
  const closeMatch = outcome === 'draw' || Math.abs(playerScore - opponentScore) <= 1 || rounds >= 5;

  if (nonlethalRingRule) {
    notes.push('Sanctioned circuit ring rule: nonlethal knockout & referee medical stabilization apply (no forced game-over on defeat).');
  }

  const outcomeLabel =
    outcome === 'win'
      ? 'Victory'
      : outcome === 'loss'
        ? 'Defeat (Bracket Continues)'
        : outcome === 'draw'
          ? 'Draw'
          : outcome === 'withdrawal'
            ? 'Tactical Withdrawal'
            : 'Double Withdrawal';

  return {
    schemaVersion: 1,
    receiptId: input.receiptId,
    regionId: input.regionId,
    matchId: input.matchId,
    format: input.format,
    rivalTeamId: input.rivalTeamId,
    outcome,
    reason,
    rounds,
    differential,
    playerScore,
    opponentScore,
    closeMatch,
    nonlethalRingRule,
    survivingHp,
    adjudicationNotes: notes,
    summary:
      payload?.summary ??
      `${input.matchId} (${input.format}) settled in ${rounds} rounds — ${outcomeLabel} [${playerScore}–${opponentScore}].`,
    settledAtIso: input.settledAtIso ?? new Date().toISOString(),
  };
}
